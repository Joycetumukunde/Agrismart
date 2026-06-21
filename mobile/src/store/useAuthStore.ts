import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface UserSession {
  id?: number;
  phone: string;
  role: "farmer" | "officer" | "dealer";
  language: "en" | "rw";
  fullName?: string;
  email?: string;
}

interface AuthState {
  user: UserSession | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isOffline: boolean;
  isManualOffline: boolean;
  
  // Actions
  loginSuccess: (user: UserSession, accessToken: string, refreshToken: string) => Promise<void>;
  logout: () => Promise<void>;
  updateLanguage: (lang: "en" | "rw") => Promise<void>;
  updateProfileName: (name: string) => void;
  loadStoredSession: () => Promise<void>;
  setOffline: (offline: boolean) => void;
  setManualOffline: (manualOffline: boolean) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: true,
  isOffline: false,
  isManualOffline: false,

  loginSuccess: async (user, accessToken, refreshToken) => {
    try {
      await AsyncStorage.setItem("auth_user", JSON.stringify(user));
      await AsyncStorage.setItem("auth_access_token", accessToken);
      await AsyncStorage.setItem("auth_refresh_token", refreshToken);
      
      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (e) {
      console.error("Error saving auth state to storage", e);
    }
  },

  logout: async () => {
    try {
      await AsyncStorage.removeItem("auth_user");
      await AsyncStorage.removeItem("auth_access_token");
      await AsyncStorage.removeItem("auth_refresh_token");
      
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
      });
    } catch (e) {
      console.error("Error clearing auth state", e);
    }
  },

  updateLanguage: async (lang) => {
    const { user } = get();
    if (user) {
      const updatedUser = { ...user, language: lang };
      await AsyncStorage.setItem("auth_user", JSON.stringify(updatedUser));
      set({ user: updatedUser });
    }
  },

  updateProfileName: (name) => {
    const { user } = get();
    if (user) {
      const updatedUser = { ...user, fullName: name };
      AsyncStorage.setItem("auth_user", JSON.stringify(updatedUser));
      set({ user: updatedUser });
    }
  },

  loadStoredSession: async () => {
    set({ isLoading: true });
    try {
      const storedUser = await AsyncStorage.getItem("auth_user");
      const storedAccess = await AsyncStorage.getItem("auth_access_token");
      const storedRefresh = await AsyncStorage.getItem("auth_refresh_token");
      
      if (storedUser && storedAccess && storedRefresh) {
        const parsedUser = JSON.parse(storedUser);
        // Force logout if the stored user role is invalid or represents the removed 'admin' role
        if (parsedUser.role !== "farmer" && parsedUser.role !== "officer" && parsedUser.role !== "dealer") {
          await AsyncStorage.removeItem("auth_user");
          await AsyncStorage.removeItem("auth_access_token");
          await AsyncStorage.removeItem("auth_refresh_token");
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
            isLoading: false,
          });
        } else {
          set({
            user: parsedUser,
            accessToken: storedAccess,
            refreshToken: storedRefresh,
            isAuthenticated: true,
            isLoading: false,
          });
        }
      } else {
        set({ isLoading: false });
      }
    } catch (e) {
      console.error("Failed to load stored session", e);
      set({ isLoading: false });
    }
  },

  setOffline: (offline) => set({ isOffline: offline }),
  setManualOffline: (manualOffline) => set({ isManualOffline: manualOffline }),
}));
