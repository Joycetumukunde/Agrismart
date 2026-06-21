import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform, ActivityIndicator } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useAuthStore } from "../store/useAuthStore";
import { COLORS } from "../utils/theme";
import { initOfflineDb } from "../services/offlineDb";
import { API_BASE_URL, syncOfflineActions } from "../services/api";
import {
  HomeIcon,
  CropIcon,
  HistoryIcon,
  ChatIcon,
  SettingsIcon,
  AssignmentIcon,
  StoreIcon,
  BoxIcon,
} from "../components/Icons";

// Import Auth screens
import {
  SplashScreen,
  WelcomeScreen,
  RegisterScreen,
  LoginScreen,
  FarmerProfileSetupScreen,
  DealerProfileSetupScreen,
  OfficerProfileSetupScreen,
  ForgotPasswordScreen,
  ChangePinScreen,
} from "../screens/AuthScreens";

// Import Farmer screens
import {
  FarmerHomeScreen,
  NewRecommendationScreen,
  RecommendationResultScreen,
  RecommendationHistoryScreen,
  CostCalculatorScreen,
  CropCalendarScreen,
  NotificationsScreen,
  MarketplaceScreen,
  FarmerOrdersScreen,
} from "../screens/FarmerScreens";

// Import Chat screen
import { ChatScreen } from "../screens/ChatScreen";

// Import Staff & Shared screens
import {
  OfficerHomeScreen,
  FarmerDetailScreen,
  ReviewRecommendationScreen,
  FieldNotesScreen,
  FlagIssueScreen,
  DealerHomeScreen,
  OrderListScreen,
  OrderDetailScreen,
  StockManagementScreen,
  SettingsScreen,
  OfficerAlertsScreen,
  DealerAlertsScreen,
} from "../screens/StaffScreens";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// ================= OFFLINE DB SETUP =================
const OfflineDbInitializer = () => {
  useEffect(() => {
    initOfflineDb();
    useAuthStore.getState().loadStoredSession();
  }, []);
  return null;
};

// ================= I. FARMER TAB NAVIGATOR =================
const FarmerTabNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={FarmerHomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => <HomeIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="NewRecommendation"
        component={NewRecommendationScreen}
        options={{
          tabBarLabel: "Advice Form",
          tabBarIcon: ({ color, size }) => <CropIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="History"
        component={RecommendationHistoryScreen}
        options={{
          tabBarLabel: "History",
          tabBarIcon: ({ color, size }) => <HistoryIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          tabBarLabel: "Advisor Chat",
          tabBarIcon: ({ color, size }) => <ChatIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: "Settings",
          tabBarIcon: ({ color, size }) => <SettingsIcon color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
};

// ================= II. EXTENSION OFFICER TAB NAVIGATOR =================
const OfficerTabNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="SupervisorDashboard"
        component={OfficerHomeScreen}
        options={{
          tabBarLabel: "Supervisor",
          tabBarIcon: ({ color, size }) => <AssignmentIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Alerts"
        component={OfficerAlertsScreen}
        options={{
          tabBarLabel: "Alerts",
          tabBarIcon: ({ color, size }) => <ChatIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: "Settings",
          tabBarIcon: ({ color, size }) => <SettingsIcon color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
};

// ================= III. AGRO-DEALER TAB NAVIGATOR =================
const DealerTabNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="DealerDashboard"
        component={DealerHomeScreen}
        options={{
          tabBarLabel: "Dashboard",
          tabBarIcon: ({ color, size }) => <StoreIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="OrderList"
        component={OrderListScreen}
        options={{
          tabBarLabel: "Orders",
          tabBarIcon: ({ color, size }) => <BoxIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="StockManagement"
        component={StockManagementScreen}
        options={{
          tabBarLabel: "Stock",
          tabBarIcon: ({ color, size }) => <CropIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Alerts"
        component={DealerAlertsScreen}
        options={{
          tabBarLabel: "Alerts",
          tabBarIcon: ({ color, size }) => <ChatIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: "Settings",
          tabBarIcon: ({ color, size }) => <SettingsIcon color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
};

// ================= ROOT NAVIGATION STACK =================
export const RootNavigator = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const user = useAuthStore((state) => state.user);
  const setOffline = useAuthStore((state) => state.setOffline);
  const isOffline = useAuthStore((state) => state.isOffline); // ✅ FIXED: moved above early return

  useEffect(() => {
    initOfflineDb();
    useAuthStore.getState().loadStoredSession();

    let wasOffline = false;

    const checkConnection = async () => {
      if (useAuthStore.getState().isManualOffline) {
        setOffline(true);
        wasOffline = true;
        return;
      }

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(API_BASE_URL, {
          method: "GET",
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.status === 200 || res.ok) {
          setOffline(false);
          if (wasOffline) {
            wasOffline = false;
            syncOfflineActions();
          } else {
            syncOfflineActions();
          }
        } else {
          wasOffline = true;
          setOffline(true);
        }
      } catch (err) {
        wasOffline = true;
        setOffline(true);
      }
    };

    checkConnection();
    const interval = setInterval(checkConnection, 10000);

    return () => clearInterval(interval);
  }, []);

  if (isLoading) {
    return null;
  }

  return (
    <View style={{ flex: 1 }}>
      {isAuthenticated && isOffline && <OfflineBanner />}
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {!isAuthenticated ? (
            <>
              <Stack.Screen name="Splash" component={SplashScreen} />
              <Stack.Screen name="Welcome" component={WelcomeScreen} />
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
              <Stack.Screen name="FarmerProfileSetup" component={FarmerProfileSetupScreen} />
              <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            </>
          ) : (
            <>
              {user?.role === "farmer" && (
                <>
                  {!user?.fullName ? (
                    <>
                      <Stack.Screen name="FarmerProfileSetup" component={FarmerProfileSetupScreen} />
                      <Stack.Screen name="FarmerTabs" component={FarmerTabNavigator} />
                    </>
                  ) : (
                    <>
                      <Stack.Screen name="FarmerTabs" component={FarmerTabNavigator} />
                      <Stack.Screen name="FarmerProfileSetup" component={FarmerProfileSetupScreen} />
                    </>
                  )}
                  <Stack.Screen name="RecommendationResult" component={RecommendationResultScreen} />
                  <Stack.Screen name="CostCalculator" component={CostCalculatorScreen} />
                  <Stack.Screen name="CropCalendar" component={CropCalendarScreen} />
                  <Stack.Screen name="Notifications" component={NotificationsScreen} />
                  <Stack.Screen name="AIChatbot" component={ChatScreen} />
                  <Stack.Screen name="Marketplace" component={MarketplaceScreen} />
                  <Stack.Screen name="FarmerOrders" component={FarmerOrdersScreen} />
                </>
              )}

              {user?.role === "officer" && (
                <>
                  {!user?.fullName || user?.fullName === "Extension Officer" ? (
                    <>
                      <Stack.Screen name="OfficerProfileSetup" component={OfficerProfileSetupScreen} />
                      <Stack.Screen name="OfficerTabs" component={OfficerTabNavigator} />
                    </>
                  ) : (
                    <>
                      <Stack.Screen name="OfficerTabs" component={OfficerTabNavigator} />
                      <Stack.Screen name="OfficerProfileSetup" component={OfficerProfileSetupScreen} />
                    </>
                  )}
                  <Stack.Screen name="FarmerDetail" component={FarmerDetailScreen} />
                  <Stack.Screen name="ReviewRecommendation" component={ReviewRecommendationScreen} />
                  <Stack.Screen name="FieldNotes" component={FieldNotesScreen} />
                  <Stack.Screen name="FlagIssue" component={FlagIssueScreen} />
                </>
              )}

              {user?.role === "dealer" && (
                <>
                  {!user?.fullName ? (
                    <>
                      <Stack.Screen name="DealerProfileSetup" component={DealerProfileSetupScreen} />
                      <Stack.Screen name="DealerTabs" component={DealerTabNavigator} />
                    </>
                  ) : (
                    <>
                      <Stack.Screen name="DealerTabs" component={DealerTabNavigator} />
                      <Stack.Screen name="DealerProfileSetup" component={DealerProfileSetupScreen} />
                    </>
                  )}
                  <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
                </>
              )}


              <Stack.Screen name="ChangePin" component={ChangePinScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
};

// ================= OFFLINE BANNER =================
const OfflineBanner = () => {
  const user = useAuthStore((state) => state.user);
  const lang = user?.language || "en";
  const [syncing, setSyncing] = useState(false);

  const handleManualSync = async () => {
    setSyncing(true);
    await syncOfflineActions();
    setSyncing(false);
  };

  return (
    <View style={styles.offlineBannerContainer}>
      <Text style={styles.offlineBannerText}>
        ⚠️ {lang === "rw"
          ? "Nta murandasi: Ibikorerwa offline bizasinkwa nyuma"
          : "Offline Mode: Actions will sync later"}
      </Text>
      <TouchableOpacity
        style={styles.syncButton}
        onPress={handleManualSync}
        disabled={syncing}
        activeOpacity={0.7}
      >
        {syncing ? (
          <ActivityIndicator size="small" color="#d35400" />
        ) : (
          <Text style={styles.syncButtonText}>
            {lang === "rw" ? "Guhuza" : "Sync"}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  offlineBannerContainer: {
    position: "absolute",
    top: Platform.OS === "ios" ? 50 : 35,
    left: 16,
    right: 16,
    backgroundColor: "rgba(211, 84, 0, 0.96)",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    zIndex: 99999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  offlineBannerText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  syncButton: {
    backgroundColor: "#ffffff",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 4,
    minHeight: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  syncButtonText: {
    color: "#d35400",
    fontSize: 12,
    fontWeight: "700",
  },
});

export default RootNavigator;