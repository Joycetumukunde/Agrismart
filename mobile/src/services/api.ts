import axios from "axios";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { useAuthStore } from "../store/useAuthStore";

// Dynamically resolve local development machine IP for mobile apps in local environment
const getDevHostIp = (): string => {
  // Constants.expoConfig?.hostUri is populated when running the Expo development server
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(":")[0];
    if (/^[0-9.]+$/.test(ip)) {
      return ip;
    }
  }
  return "192.168.1.20"; // Fallback to last known working local IP
};

const devIp = getDevHostIp();

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 
  (Platform.OS === "web"
    ? "http://127.0.0.1:8001"
    : `http://${devIp}:8001`);

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to inject JWT token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // Check if error is 401 Unauthorized and not already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      const refreshToken = useAuthStore.getState().refreshToken;
      const phone = useAuthStore.getState().user?.phone;
      
      if (refreshToken && phone) {
        try {
          // Attempt to get a new access token
          const res = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh-token`, {
            refresh_token: refreshToken,
            phone: phone,
            pin: "0000" // dummy PIN for validation
          });
          
          if (res.status === 200) {
            const newAccessToken = res.data.access_token;
            
            // Save new token in Zustand store
            const user = useAuthStore.getState().user;
            if (user) {
              await useAuthStore.getState().loginSuccess(user, newAccessToken, refreshToken);
            }
            
            // Update auth header and retry failed request
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return api(originalRequest);
          }
        } catch (refreshError) {
          console.error("Token refresh failed. Logging out user...", refreshError);
          await useAuthStore.getState().logout();
        }
      }
    }
    return Promise.reject(error);
  }
);

// Replay and synchronize queued offline requests to backend in sequential order
export const syncOfflineActions = async (): Promise<void> => {
  try {
    const { getOfflineQueue, deleteQueueAction, updateQueueActionPayload } = require("./offlineDb");
    const queue = getOfflineQueue();
    if (queue.length === 0) return;

    console.log(`[Offline Sync] Restored connection detected. Syncing ${queue.length} actions...`);

    for (const action of queue) {
      try {
        const payloadObj = JSON.parse(action.payload);
        let response;
        
        if (action.method === "POST") {
          response = await api.post(action.endpoint, payloadObj);
        } else if (action.method === "PUT") {
          response = await api.put(action.endpoint, payloadObj);
        } else if (action.method === "DELETE") {
          response = await api.delete(action.endpoint, { data: payloadObj });
        }

        // Successfully synchronized, remove from SQLite queue
        deleteQueueAction(action.id);
        console.log(`[Offline Sync] Synced successfully: [${action.method}] ${action.endpoint}`);

        // Reference Resolution: If we successfully synced an offline-generated recommendation,
        // it now has a new database-generated ID. We must find any subsequent split orders
        // in the queue that reference the old temporary ID and replace it with the new real ID.
        if (action.endpoint === "/api/v1/farmers/recommendations" && response && response.data) {
          const oldTempId = payloadObj.id;
          const newRealId = response.data.id;
          
          if (oldTempId && newRealId && oldTempId !== newRealId) {
            console.log(`[Offline Sync] Resolution mapping: Temp recommendation ID ${oldTempId} -> Real database ID ${newRealId}`);
            
            // Loop through the remaining items in the queue
            const remainingQueue = getOfflineQueue();
            for (const item of remainingQueue) {
              try {
                const itemPayload = JSON.parse(item.payload);
                if (itemPayload.recommendation_id === oldTempId) {
                  itemPayload.recommendation_id = newRealId;
                  updateQueueActionPayload(item.id, itemPayload);
                  
                  // Also update in-memory array for current loop execution
                  const inMemAction = queue.find((a: any) => a.id === item.id);
                  if (inMemAction) {
                    inMemAction.payload = JSON.stringify(itemPayload);
                  }
                  console.log(`[Offline Sync] Updated recommendation_id reference in queue action ID ${item.id} to ${newRealId}`);
                }
              } catch (parseErr) {
                console.error(`[Offline Sync] Failed to parse payload for queue ID ${item.id} during resolution`, parseErr);
              }
            }
          }
        }
      } catch (err: any) {
        console.error(`[Offline Sync] Action ID ${action.id} failed to sync:`, err.response?.data?.detail || err.message || err);
        // Halt queue processing to preserve order of operations if a dependency fails
        break;
      }
    }
  } catch (syncErr) {
    console.error("[Offline Sync] Error during queue sync process", syncErr);
  }
};

