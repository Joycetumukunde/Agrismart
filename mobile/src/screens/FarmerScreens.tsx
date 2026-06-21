import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Alert,
  Switch,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuthStore } from "../store/useAuthStore";
import { useRecommendationStore, RecommendationRecord } from "../store/useRecommendationStore";
import { COLORS, BORDER_RADIUS, SPACING, SHADOWS } from "../utils/theme";
import { api } from "../services/api";
import { useTranslation } from "../utils/i18n";
import {
  getCachedRecommendations,
  saveOfflineRecommendations,
  queueOfflineAction,
  getCachedProfile,
  saveOfflineProfile,
  getOfflineQueue,
} from "../services/offlineDb";
import { DISTRICTS } from "../utils/geography";
import {
  HomeIcon,
  CropIcon,
  ChatIcon,
  HistoryIcon,
  SettingsIcon,
  MapPinIcon,
  WeatherSunIcon,
  AssignmentIcon,
  StoreIcon,
  BoxIcon,
  FlagIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  BellIcon,
} from "../components/Icons";

// ================= 1. FARMER HOME DASHBOARD =================
export const FarmerHomeScreen = ({ navigation }: any) => {
  const user = useAuthStore((state) => state.user);
  const { history, setHistory } = useRecommendationStore();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [weather, setWeather] = useState<any>({ temp: 22, desc: "Scattered Clouds" });

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    // 1. Attempt to load offline profile first
    const offlineProf = getCachedProfile();
    setProfile(offlineProf);
    if (offlineProf) {
      fetchWeather(offlineProf.district);
    }

    try {
      // Fetch online profile
      const profRes = await api.get("/api/v1/farmers/profile");
      setProfile(profRes.data);
      saveOfflineProfile(profRes.data);
      fetchWeather(profRes.data.district);
      
      // Fetch online recommendations
      const recsRes = await api.get("/api/v1/farmers/recommendations");
      setHistory(recsRes.data);
      saveOfflineRecommendations(recsRes.data);
    } catch (e) {
      console.log("Offline mode: Loading cached history from SQLite database.");
      // Fallback to SQLite cache
      const cachedRecs = getCachedRecommendations();
      if (cachedRecs.length > 0) {
        setHistory(cachedRecs);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchWeather = async (district: string) => {
    try {
      const res = await api.get(`/api/v1/weather?location=${district}`);
      setWeather({
        temp: res.data.temperature_c,
        desc: res.data.description
      });
    } catch (err) {
      console.log("Offline Weather mock.");
    }
  };

  const selectRecommendation = (rec: RecommendationRecord) => {
    useRecommendationStore.getState().setActiveRecommendation(rec);
    navigation.navigate("RecommendationResult");
  };

  const lang = user?.language || "en";

  return (
    <ScrollView style={styles.container}>
      <View style={styles.dashboardHeader}>
        <View>
          <Text style={styles.welcomeText}>
            {lang === "rw" ? "Muraho," : "Hello,"}
          </Text>
          <Text style={styles.nameText}>{profile?.full_name || user?.email || user?.phone}</Text>
        </View>
        <TouchableOpacity style={[styles.notiBadge, { backgroundColor: "rgba(45, 122, 58, 0.1)", borderWidth: 0 }]} onPress={() => navigation.navigate("Notifications")}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 4 }}>
            <BellIcon color={COLORS.primary} size={18} />
            <Text style={[styles.notiBadgeText, { marginLeft: 4, color: COLORS.primary, fontWeight: "bold" }]}>3</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Weather Widget */}
      <View style={styles.weatherCard}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: SPACING.xs }}>
          <WeatherSunIcon color="#f39c12" size={24} />
          <Text style={[styles.weatherTitle, { marginLeft: 8, marginBottom: 0 }]}>
            {lang === "rw"
              ? `Ikirere cy'i ${profile?.district || "Musanze"}${profile?.sector && profile?.cell ? ` (${profile.sector}, ${profile.cell})` : ""}`
              : `${profile?.district || "Musanze"}${profile?.sector && profile?.cell ? ` (${profile.sector}, ${profile.cell})` : ""} Weather`
            }
          </Text>
        </View>
        <Text style={styles.weatherTemp}>{weather.temp}°C</Text>
        <Text style={styles.weatherDesc}>
          {lang === "rw"
            ? `${weather.desc} • Ibihe byiza byo gushyiramo ${profile?.primary_crop === "Irish Potato" ? "NPK" : "DAP"}`
            : `${weather.desc} • Perfect conditions for applying ${profile?.primary_crop === "Irish Potato" ? "NPK" : "DAP"}`
          }
        </Text>
      </View>

      {/* Assigned Extension Officer Widget */}
      {profile?.assigned_officer && (
        <View style={[styles.recItemCard, { borderLeftColor: COLORS.primary, padding: SPACING.md, marginBottom: SPACING.md }]}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(45, 122, 58, 0.1)", alignItems: "center", justifyContent: "center", marginRight: 10 }}>
              <AssignmentIcon color={COLORS.primary} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, color: COLORS.textSecondary, fontWeight: "600" }}>
                {lang === "rw" ? "Umugenzuzi w'ubuhinzi wakugenewe" : "Assigned Extension Officer"}
              </Text>
              <Text style={{ fontSize: 16, fontWeight: "bold", color: COLORS.textPrimary }}>
                {profile.assigned_officer.name || "Field Officer"}
              </Text>
              {profile.assigned_officer.email && (
                <Text style={{ fontSize: 12, color: COLORS.textSecondary, marginTop: 2 }}>
                  ✉️ {profile.assigned_officer.email}
                </Text>
              )}
            </View>
          </View>
          <View style={{ borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: 8, paddingTop: 8 }}>
            <Text style={{ fontSize: 13, color: COLORS.textPrimary, fontWeight: "600" }}>
              {lang === "rw" ? "📞 Telefone: " : "📞 Phone: "}
              <Text style={{ fontWeight: "normal", color: COLORS.textSecondary }}>{profile.assigned_officer.phone}</Text>
            </Text>
          </View>
        </View>
      )}

      {/* Grid Menu Actions */}
      <Text style={styles.sectionTitle}>
        {lang === "rw" ? "Ibikorwa Byihuse" : "Quick Actions"}
      </Text>
      <View style={styles.menuGrid}>
        <TouchableOpacity style={styles.menuCard} onPress={() => navigation.navigate("NewRecommendation")}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(45, 122, 58, 0.1)", alignItems: "center", justifyContent: "center", marginBottom: SPACING.xs }}>
            <CropIcon color={COLORS.primary} size={26} />
          </View>
          <Text style={styles.menuLabel}>
            {lang === "rw" ? "Habwa Inama" : "Get Recommendation"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuCard} onPress={() => {
          if (history.length > 0) {
            useRecommendationStore.getState().setActiveRecommendation(history[0]);
            navigation.navigate("AIChatbot");
          } else {
            Alert.alert(
              lang === "rw" ? "Inama irakenewe" : "Recommendation Required",
              lang === "rw"
                ? "Nyamuneka banza uhabwe inama mbere yo gutangiza ikiganiro!"
                : "Please get a recommendation first to launch the chatbot!"
            );
          }
        }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(45, 122, 58, 0.1)", alignItems: "center", justifyContent: "center", marginBottom: SPACING.xs }}>
            <ChatIcon color={COLORS.primary} size={26} />
          </View>
          <Text style={styles.menuLabel}>AI Chatbot</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuCard} onPress={() => {
          if (history.length > 0) {
            useRecommendationStore.getState().setActiveRecommendation(history[0]);
            navigation.navigate("CostCalculator");
          } else {
            Alert.alert(
              lang === "rw" ? "Inama irakenewe" : "Recommendation Required",
              lang === "rw"
                ? "Banza uhabwe inama kugira ngo ubare ibiciro."
                : "Get a recommendation first to calculate costs."
            );
          }
        }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(45, 122, 58, 0.1)", alignItems: "center", justifyContent: "center", marginBottom: SPACING.xs }}>
            <StoreIcon color={COLORS.primary} size={26} />
          </View>
          <Text style={styles.menuLabel}>
            {lang === "rw" ? "Kubara Ibiciro" : "Cost Calculator"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuCard} onPress={() => navigation.navigate("CropCalendar")}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(45, 122, 58, 0.1)", alignItems: "center", justifyContent: "center", marginBottom: SPACING.xs }}>
            <AssignmentIcon color={COLORS.primary} size={26} />
          </View>
          <Text style={styles.menuLabel}>
            {lang === "rw" ? "Ingengabihe" : "Crop Calendar"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Recent Recommendations List */}
      <View style={styles.flexRowBetween}>
        <Text style={styles.sectionTitle}>
          {lang === "rw" ? "Inama Ziheruka" : "Recent Recommendations"}
        </Text>
        <TouchableOpacity onPress={() => navigation.navigate("RecommendationHistory")}>
          <Text style={styles.viewAllText}>
            {lang === "rw" ? "Reba Zose" : "View All"}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ margin: SPACING.lg }} />
      ) : history.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            {lang === "rw"
              ? "Nta nama ziratangwa. Kanda hepfo kugira ngo utangire!"
              : "No recommendations generated yet. Tap below to start!"}
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate("NewRecommendation")}>
            <Text style={styles.primaryButtonText}>
              {lang === "rw" ? "Habwa Inama Nshya" : "Get New Recommendation"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        history.slice(0, 3).map((item) => (
          <TouchableOpacity key={item.id} style={styles.recItemCard} onPress={() => selectRecommendation(item)}>
            <View style={styles.recItemHeader}>
              <Text style={styles.recItemTitle}>{item.crop_type} ({item.season})</Text>
              <Text style={styles.recItemDate}>{new Date(item.created_at).toLocaleDateString("en-GB")}</Text>
            </View>
            <Text style={styles.recItemDetails}>
              {lang === "rw" ? "Ifumbire: " : "Fertilizer: "} {item.fertilizer_qty_kg_ha} kg/ha of {item.fertilizer_type}
            </Text>
            <Text style={styles.recItemDetails}>
              {lang === "rw" ? "Ubwoko bw'Imbuto: " : "Seed Variety: "} {item.seed_variety}
            </Text>
          </TouchableOpacity>
        ))
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

// ================= 2. NEW RECOMMENDATION SCREEN =================
export const NewRecommendationScreen = ({ navigation }: any) => {
  const { t } = useTranslation();
  const { addRecommendation } = useRecommendationStore();
  const [profile, setProfile] = useState<any>(null);
  
  const [cropType, setCropType] = useState("Maize");
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>(["Season A"]);
  const [district, setDistrict] = useState("Musanze");
  const [soilCondition, setSoilCondition] = useState("");
  const [budget, setBudget] = useState("");
  const [budgetSeasons, setBudgetSeasons] = useState(1);
  const [landSize, setLandSize] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // 1. Load from cache first
    const offlineProf = getCachedProfile();
    if (offlineProf) {
      setProfile(offlineProf);
      setCropType(offlineProf.crop_season_a || offlineProf.primary_crop || "Maize");
      setLandSize(offlineProf.land_size_ha.toString());
      setDistrict(offlineProf.district);
    }

    // 2. Load online profile to sync latest changes
    const syncProfile = async () => {
      try {
        const res = await api.get("/api/v1/farmers/profile");
        if (res.data) {
          setProfile(res.data);
          saveOfflineProfile(res.data);
          setLandSize(res.data.land_size_ha.toString());
          setDistrict(res.data.district);
          // Auto-align default crop type based on the currently selected season
          const s = selectedSeasons[0] || "Season A";
          if (s === "Season A") {
            setCropType(res.data.crop_season_a || res.data.primary_crop || "Maize");
          } else if (s === "Season B") {
            setCropType(res.data.crop_season_b || res.data.primary_crop || "Maize");
          } else if (s === "Season C") {
            setCropType(res.data.crop_season_c || res.data.primary_crop || "Maize");
          }
        }
      } catch (err) {
        console.log("Could not sync online profile in recommendation screen:", err);
      }
    };
    syncProfile();
  }, []);

  const handleToggleSeason = (s: string) => {
    // If budget covers 1 season, it acts as a single select radio button
    if (budgetSeasons === 1) {
      setSelectedSeasons([s]);
      if (profile) {
        if (s === "Season A") {
          setCropType(profile.crop_season_a || profile.primary_crop || "Maize");
        } else if (s === "Season B") {
          setCropType(profile.crop_season_b || profile.primary_crop || "Maize");
        } else if (s === "Season C") {
          setCropType(profile.crop_season_c || profile.primary_crop || "Maize");
        }
      }
      return;
    }

    // If multi-season selection (based on budget seasons limit)
    if (selectedSeasons.includes(s)) {
      // Allow deselecting as long as we keep at least 1 season selected
      if (selectedSeasons.length > 1) {
        setSelectedSeasons(selectedSeasons.filter(item => item !== s));
      }
    } else {
      if (selectedSeasons.length < budgetSeasons) {
        setSelectedSeasons([...selectedSeasons, s]);
      } else {
        // Rolling selection: drop first item and append new one
        const nextSeasons = [...selectedSeasons.slice(1), s];
        setSelectedSeasons(nextSeasons);
      }
    }
  };

  const handleBudgetSeasonsChange = (num: number) => {
    setBudgetSeasons(num);
    if (num === 1) {
      setSelectedSeasons([selectedSeasons[0] || "Season A"]);
    } else if (num === 2) {
      if (selectedSeasons.length === 3) {
        setSelectedSeasons([selectedSeasons[0], selectedSeasons[1]]);
      } else if (selectedSeasons.length === 1) {
        const remaining = ["Season A", "Season B", "Season C"].filter(s => !selectedSeasons.includes(s));
        setSelectedSeasons([...selectedSeasons, remaining[0]]);
      }
    } else if (num === 3) {
      setSelectedSeasons(["Season A", "Season B", "Season C"]);
    }
  };

  const handleGetRecommendation = async () => {
    if (!budget || !landSize) {
      Alert.alert(
        t("common.error", "Error"), 
        t("recommendation.validationError", "Budget and land size are required. Please check that land size is configured in your farm profile.")
      );
      return;
    }

    setLoading(true);
    try {
      const seasonString = selectedSeasons.join(", ");
      const payload = {
        crop_type: cropType,
        season: seasonString,
        soil_condition: soilCondition ? soilCondition.trim() : null,
        budget_rwf: parseFloat(budget),
        budget_seasons: budgetSeasons,
        land_size_ha: parseFloat(landSize),
        district: district
      };

      const res = await api.post("/api/v1/recommend", payload);
      const generatedRec: RecommendationRecord = res.data;

      // Commit to global zustand store and cache locally
      await addRecommendation(generatedRec);
      
      navigation.navigate("RecommendationResult");
    } catch (e: any) {
      console.log("Inference request failed online. Queuing actions offline.");
      
      const seasonString = selectedSeasons.join(", ");
      // FALLBACK RULE-BASED OFFLINE ENGINE
      const estimatedRes = {
        id: Math.floor(Math.random() * 1000) + 2000,
        farmer_id: 1,
        crop_type: cropType,
        season: seasonString,
        soil_condition: soilCondition,
        budget_rwf: parseFloat(budget),
        budget_seasons: budgetSeasons,
        land_size_ha: parseFloat(landSize),
        fertilizer_type: cropType === "Irish Potato" ? "NPK" : "DAP",
        fertilizer_qty_kg_ha: cropType === "Irish Potato" ? 150.0 : 80.0,
        seed_variety: cropType === "Maize" ? "Z607" : "CAB2",
        pesticide_needed: cropType === "Irish Potato",
        pesticide_type: cropType === "Irish Potato" ? "Mancozeb" : "None",
        confidence_score: 0.95,
        created_at: new Date().toISOString()
      };

      // Add to store history & queue for backend sync
      await addRecommendation(estimatedRes);
      queueOfflineAction("/api/v1/farmers/recommendations", "POST", estimatedRes);

      navigation.navigate("RecommendationResult");
    } finally {
      setLoading(false);
    }
  };

  const SEASONS = ["Season A", "Season B", "Season C"];
  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{t("recommendation.formTitle")}</Text>

      {profile && (
        <View style={{
          backgroundColor: "rgba(45, 122, 58, 0.05)",
          borderWidth: 1,
          borderColor: "rgba(45, 122, 58, 0.15)",
          borderRadius: BORDER_RADIUS.input,
          padding: SPACING.sm,
          marginBottom: SPACING.md,
          alignItems: "center",
        }}>
          <Text style={{
            fontSize: 14,
            color: COLORS.primary,
            fontWeight: "600",
          }}>
            {t("recommendation.profileSummary")
              .replace("{{crop}}", cropType)
              .replace("{{size}}", landSize)
              .replace("{{district}}", district)
            }
          </Text>
        </View>
      )}

      <Text style={styles.label}>{t("recommendation.season")} ({selectedSeasons.length}/{budgetSeasons})</Text>
      <View style={styles.gridRow}>
        {SEASONS.map((s) => {
          const isSelected = selectedSeasons.includes(s);
          return (
            <TouchableOpacity
              key={s}
              style={[styles.gridCard, isSelected && styles.gridCardActive]}
              onPress={() => handleToggleSeason(s)}
            >
              <Text style={[styles.gridText, isSelected && styles.gridTextActive]}>{s}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.label}>{t("recommendation.budget")}</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. 80000"
        value={budget}
        onChangeText={setBudget}
        keyboardType="number-pad"
      />

      <Text style={styles.label}>{t("recommendation.coverage")}</Text>
      <View style={styles.gridRow}>
        {[1, 2, 3].map((num) => (
          <TouchableOpacity
            key={num}
            style={[styles.gridCardMini, budgetSeasons === num && styles.gridCardActive]}
            onPress={() => handleBudgetSeasonsChange(num)}
          >
            <Text style={[styles.gridTextMini, budgetSeasons === num && styles.gridTextActive]}>
              {num} {num === 1 ? (t("settings.language") === "App Language" ? "Season" : "Igihe") : (t("settings.language") === "App Language" ? "Seasons" : "Ibihe")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.primaryButton} onPress={handleGetRecommendation} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{t("recommendation.getBtn")}</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
};

// ================= 3. RECOMMENDATION RESULT SCREEN =================
export const RecommendationResultScreen = ({ navigation }: any) => {
  const { activeRecommendation } = useRecommendationStore();
  const profile = getCachedProfile();

  if (!activeRecommendation) return null;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <Text style={styles.screenTitle}>Input Recommendation</Text>
        
        <View style={styles.confidenceContainer}>
          <Text style={styles.confidenceLabel}>ML Prediction Confidence</Text>
          <View style={styles.confidenceBadge}>
            <Text style={styles.confidenceText}>{(activeRecommendation.confidence_score * 100).toFixed(0)}% Accuracy</Text>
          </View>
        </View>

        {/* Dynamic Card */}
        <View style={styles.resultCard}>
          <Text style={styles.resultCardTitle}>{activeRecommendation.crop_type} ({activeRecommendation.season})</Text>
          
          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Fertilizer Recommendation</Text>
            <Text style={styles.resultValue}>{activeRecommendation.fertilizer_qty_kg_ha} kg/ha of {activeRecommendation.fertilizer_type}</Text>
          </View>

          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Recommended Seed Variety</Text>
            <Text style={styles.resultValue}>{activeRecommendation.seed_variety}</Text>
          </View>

          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Pesticide Protection</Text>
            <Text style={styles.resultValue}>
              {activeRecommendation.pesticide_needed 
                ? `Apply ${activeRecommendation.pesticide_type} as preventive spray.`
                : "No pesticide treatment recommended."}
            </Text>
          </View>

          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Target Soil Profile</Text>
            <Text style={styles.resultValue}>{profile?.soil_type || "Loam"}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.resultFooter}>
        <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate("AIChatbot")}>
          <Text style={styles.primaryButtonText}>🤖 Explain this to me</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate("CostCalculator")}>
          <Text style={styles.secondaryButtonText}>🧮 Calculate Costs</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ================= 4. RECOMMENDATION HISTORY SCREEN =================
export const RecommendationHistoryScreen = ({ navigation }: any) => {
  const { history } = useRecommendationStore();

  const handleSelect = (rec: RecommendationRecord) => {
    useRecommendationStore.getState().setActiveRecommendation(rec);
    navigation.navigate("RecommendationResult");
  };

  return (
    <View style={styles.container}>
      <Text style={styles.screenTitle}>My Recommendation History</Text>
      
      <FlatList
        data={history}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.historyCard} onPress={() => handleSelect(item)}>
            <View style={styles.recItemHeader}>
              <Text style={styles.historyCardTitle}>{item.crop_type} ({item.season})</Text>
              <Text style={styles.recItemDate}>{new Date(item.created_at).toLocaleDateString("en-GB")}</Text>
            </View>
            <Text style={styles.historyCardDetail}>
              Inputs: {item.fertilizer_qty_kg_ha} kg {item.fertilizer_type} + {item.seed_variety} seeds.
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

// ================= 5. COST CALCULATOR SCREEN =================
export const CostCalculatorScreen = ({ navigation }: any) => {
  const { activeRecommendation } = useRecommendationStore();
  
  // Seed initial price guides in RWF
  const [fertPrice, setFertPrice] = useState("1200"); // 1200 RWF per kg
  const [seedPrice, setSeedPrice] = useState("2000"); // 2000 RWF per kg
  const [pestPrice, setPestPrice] = useState("15000"); // 15000 RWF per Liter

  if (!activeRecommendation) return null;

  // Calculators
  const land = activeRecommendation.land_size_ha;
  const fertQty = activeRecommendation.fertilizer_qty_kg_ha * land;
  const seedQty = 25.0 * land; // Estimate 25 kg seed per ha
  const pestQty = activeRecommendation.pesticide_needed ? 2.0 * land : 0.0; // 2L per ha

  const fertCost = fertQty * parseFloat(fertPrice || "0");
  const seedCost = seedQty * parseFloat(seedPrice || "0");
  const pestCost = pestQty * parseFloat(pestPrice || "0");
  
  const totalCost = fertCost + seedCost + pestCost;
  const budget = activeRecommendation.budget_rwf;
  const budgetSeasons = activeRecommendation.budget_seasons || 1;
  const seasonalBudget = budget / budgetSeasons;
  const isWithinBudget = totalCost <= seasonalBudget;

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>Input Cost Calculator</Text>
      
      <View style={[styles.budgetIndicatorCard, isWithinBudget ? styles.budgetGreen : styles.budgetRed]}>
        <Text style={styles.indicatorLabel}>Total Cost vs Seasonal Budget</Text>
        <Text style={styles.indicatorValue}>{totalCost.toLocaleString()} RWF</Text>
        <Text style={styles.indicatorLabel}>Total Budget: {budget.toLocaleString()} RWF ({budgetSeasons} {budgetSeasons === 1 ? "Season" : "Seasons"})</Text>
        <Text style={styles.indicatorLabel}>Seasonal Budget Share: {seasonalBudget.toLocaleString()} RWF</Text>
        <Text style={styles.indicatorStatus}>
          {isWithinBudget ? "✓ WITHIN SEASONAL BUDGET SHARE" : "⚠️ EXCEEDS SEASONAL BUDGET SHARE"}
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Input Unit Prices (RWF/kg)</Text>
      
      <Text style={styles.label}>{activeRecommendation.fertilizer_type} Price per kg</Text>
      <TextInput
        style={styles.input}
        value={fertPrice}
        onChangeText={setFertPrice}
        keyboardType="number-pad"
      />

      <Text style={styles.label}>{activeRecommendation.seed_variety} Seed Price per kg</Text>
      <TextInput
        style={styles.input}
        value={seedPrice}
        onChangeText={setSeedPrice}
        keyboardType="number-pad"
      />

      {activeRecommendation.pesticide_needed && (
        <View>
          <Text style={styles.label}>{activeRecommendation.pesticide_type} Pesticide Price per L</Text>
          <TextInput
            style={styles.input}
            value={pestPrice}
            onChangeText={setPestPrice}
            keyboardType="number-pad"
          />
        </View>
      )}

      {/* Calculations Breakdown */}
      <Text style={styles.sectionTitle}>Cost Breakdown</Text>
      <View style={styles.breakdownCard}>
        <View style={styles.breakdownRow}>
          <Text style={styles.breakdownLabel}>{activeRecommendation.fertilizer_type} ({fertQty.toFixed(1)} kg)</Text>
          <Text style={styles.breakdownVal}>{fertCost.toLocaleString()} RWF</Text>
        </View>
        <View style={styles.breakdownRow}>
          <Text style={styles.breakdownLabel}>{activeRecommendation.seed_variety} ({seedQty.toFixed(1)} kg)</Text>
          <Text style={styles.breakdownVal}>{seedCost.toLocaleString()} RWF</Text>
        </View>
        {activeRecommendation.pesticide_needed && (
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>{activeRecommendation.pesticide_type} ({pestQty.toFixed(1)} L)</Text>
            <Text style={styles.breakdownVal}>{pestCost.toLocaleString()} RWF</Text>
          </View>
        )}
      </View>

      <TouchableOpacity 
        style={[styles.primaryButton, { marginTop: SPACING.lg }]} 
        onPress={() => navigation.navigate("Marketplace")}
      >
        <Text style={styles.primaryButtonText}>🛒 Proceed to Purchase</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

// ================= 6. CROP CALENDAR SCREEN =================
export const CropCalendarScreen = () => {
  const profile = getCachedProfile();
  const crop = profile?.primary_crop || "Maize";

  // Pre-configured stages based on crop cycles in Rwanda
  const events = [
    { id: "1", title: "Soil preparation & Manure Application", date: "05/09/2026", color: "#F5A623", desc: "Mix organic manure with native soil. Clear weeds from fields." },
    { id: "2", title: `Planting Phase - Seed ${crop}`, date: "15/09/2026", color: "#2D7A3A", desc: "Sow seeds at depths of 5cm, spacing rows at 75cm." },
    { id: "3", title: "First Fertilizer application (DAP/NPK)", date: "10/10/2026", color: "#2D7A3A", desc: "Apply base fertilizer along planting rows." },
    { id: "4", title: "Second Fertilizer Top-Dressing (Urea)", date: "05/11/2026", color: "#2D7A3A", desc: "Top dress with Urea during rapid vegetative growth." },
    { id: "5", title: "Harvesting & Drying", date: "15/01/2027", color: "#E5E7EB", desc: "Harvest mature crops and sun-dry to ensure safe moisture levels." }
  ];

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.screenTitle}>{crop} Crop Calendar</Text>
      <Text style={styles.calendarSubText}>Timelines for Rwanda Season A cycle</Text>

      {events.map((e) => (
        <View key={e.id} style={styles.calCard}>
          <View style={[styles.calColorStrip, { backgroundColor: e.color }]} />
          <View style={styles.calCardBody}>
            <Text style={styles.calCardDate}>{e.date}</Text>
            <Text style={styles.calCardTitle}>{e.title}</Text>
            <Text style={styles.calCardDesc}>{e.desc}</Text>
          </View>
        </View>
      ))}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

// ================= 7. NOTIFICATIONS SCREEN =================
export const NotificationsScreen = () => {
  const isOffline = useAuthStore((state) => state.isOffline);
  const isManualOffline = useAuthStore((state) => state.isManualOffline);
  const setManualOffline = useAuthStore((state) => state.setManualOffline);
  const setOffline = useAuthStore((state) => state.setOffline);
  const user = useAuthStore((state) => state.user);
  const lang = user?.language || "en";
  const [queueCount, setQueueCount] = useState(0);

  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [purpose, setPurpose] = useState("");
  const [meetingAt, setMeetingAt] = useState("");
  const [requesting, setRequesting] = useState(false);

  const profile = getCachedProfile();
  const assignedOfficer = profile?.assigned_officer;

  useEffect(() => {
    // Set default date time to tomorrow 10:00 AM
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);
    const yr = tomorrow.getFullYear();
    const mo = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const dy = String(tomorrow.getDate()).padStart(2, "0");
    const hr = String(tomorrow.getHours()).padStart(2, "0");
    const mn = String(tomorrow.getMinutes()).padStart(2, "0");
    setMeetingAt(`${yr}-${mo}-${dy} ${hr}:${mn}`);
  }, []);

  useEffect(() => {
    // Fetch initial queue count
    const queue = getOfflineQueue();
    setQueueCount(queue.length);

    // Setup an interval to update the count dynamically in case actions are processed
    const interval = setInterval(() => {
      const q = getOfflineQueue();
      setQueueCount(q.length);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchMeetings();
  }, [isOffline]);

  const fetchMeetings = async () => {
    setLoading(true);
    try {
      if (!isOffline) {
        const res = await api.get("/api/v1/farmers/meetings");
        setMeetings(res.data);
        await AsyncStorage.setItem("cached_meetings", JSON.stringify(res.data));
      } else {
        const val = await AsyncStorage.getItem("cached_meetings");
        if (val) {
          setMeetings(JSON.parse(val));
        }
      }
    } catch (e) {
      console.error(e);
      const val = await AsyncStorage.getItem("cached_meetings");
      if (val) {
        setMeetings(JSON.parse(val));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestMeeting = async () => {
    if (!purpose.trim()) {
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Error",
        lang === "rw" ? "Nyamuneka andika intego y'umubonano" : "Please enter the purpose of the meeting"
      );
      return;
    }

    if (!meetingAt.trim()) {
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Error",
        lang === "rw" ? "Nyamuneka andika itariki n'isaha" : "Please enter date and time"
      );
      return;
    }

    // Validate date time format YYYY-MM-DD HH:MM
    const regex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
    if (!regex.test(meetingAt)) {
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Error",
        lang === "rw" 
          ? "Itariki n'isaha bigomba kuba mu buryo bwa: YYYY-MM-DD HH:MM" 
          : "Date & Time must be in format YYYY-MM-DD HH:MM (e.g. 2026-06-12 10:00)"
      );
      return;
    }

    // Standardize datetime
    const formattedDate = meetingAt.replace(" ", "T") + ":00Z";

    const payload = {
      meeting_at: formattedDate,
      purpose: purpose
    };

    if (isOffline) {
      // Queue offline action
      queueOfflineAction("/api/v1/farmers/meetings", "POST", payload);
      Alert.alert(
        lang === "rw" ? "Ibikozwe" : "Queued",
        lang === "rw" 
          ? "Gahunda y'umubonano yawe yatsinzwe offline kandi izasinkwa n'umurandasi" 
          : "Your appointment request has been queued offline and will sync once connection is restored."
      );
      setPurpose("");
      // Update queue count immediately
      const q = getOfflineQueue();
      setQueueCount(q.length);
    } else {
      setRequesting(true);
      try {
        await api.post("/api/v1/farmers/meetings", payload);
        Alert.alert(
          lang === "rw" ? "Gahunda Yatsinzwe" : "Appointment Requested",
          lang === "rw" ? "Gahunda yawe yo kubonana yoherejwe neza" : "Your meeting request has been submitted successfully."
        );
        setPurpose("");
        fetchMeetings();
      } catch (err: any) {
        console.error(err);
        Alert.alert(
          lang === "rw" ? "Ikibazo" : "Error",
          err.response?.data?.detail || (lang === "rw" ? "Ntiyashoboye koherezwa" : "Failed to request meeting")
        );
      } finally {
        setRequesting(false);
      }
    }
  };

  const handleToggleManualOffline = (value: boolean) => {
    setManualOffline(value);
    setOffline(value); // Update immediate status
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{lang === "rw" ? "Impiri n'Alerts" : "Scheduled Alerts"}</Text>
      
      {/* Offline Status & Sync Display */}
      <View style={[
        styles.statusCard, 
        isOffline ? styles.statusCardOffline : styles.statusCardOnline
      ]}>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>
            {lang === "rw" ? "Mimerere y'Umurandasi:" : "Network Status:"}
          </Text>
          <View style={[
            styles.statusPill, 
            isOffline ? styles.statusPillOffline : styles.statusPillOnline
          ]}>
            <Text style={styles.statusPillText}>
              {isOffline 
                ? (lang === "rw" ? "NTA MURANDASI" : "OFFLINE") 
                : (lang === "rw" ? "KURI MURANDASI" : "ONLINE")}
            </Text>
          </View>
        </View>
        
        <View style={[styles.statusRow, { marginTop: 10 }]}>
          <Text style={styles.statusLabel}>
            {lang === "rw" ? "Ibikorwa bitegereje Guhuzwa:" : "Pending Sync Actions:"}
          </Text>
          <Text style={styles.syncCountText}>
            {queueCount === 0 
              ? (lang === "rw" ? "Byose Bihujwe (0)" : "Fully Synced (0)") 
              : `${queueCount} ${lang === "rw" ? "gikorwa" : "pending action(s)"}`}
          </Text>
        </View>

        {/* Manual Offline Toggle Switch */}
        <View style={[styles.statusRow, { marginTop: 10, borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.05)", paddingTop: 8 }]}>
          <Text style={styles.statusLabel}>
            {lang === "rw" ? "Gukoresha ku Murandasi (Online Mode):" : "Online Mode:"}
          </Text>
          <Switch 
            value={!isManualOffline} 
            onValueChange={(value) => handleToggleManualOffline(!value)}
            trackColor={{ true: COLORS.primary }}
          />
        </View>
      </View>

      {/* Appointment Request Form */}
      <View style={styles.formCard}>
        <Text style={styles.formSectionTitle}>
          🗓️ {lang === "rw" ? "Saba Umubonano" : "Request Appointment"}
        </Text>
        {assignedOfficer ? (
          <Text style={styles.officerNameNotice}>
            {lang === "rw" ? `Umukozi ugukurikirana: ${assignedOfficer.name}` : `Assigned Officer: ${assignedOfficer.name}`}
          </Text>
        ) : (
          <Text style={[styles.officerNameNotice, { color: COLORS.error }]}>
            {lang === "rw" ? "Nta mukozi ugukurikirana uragenwa" : "No extension officer assigned yet"}
          </Text>
        )}

        <Text style={styles.formLabel}>
          {lang === "rw" ? "Intego y'umubonano / Ibibazo ufite" : "Purpose / Topic of Meeting"}
        </Text>
        <TextInput
          style={styles.formInput}
          placeholder={lang === "rw" ? "Ugereranyije, urashaka guhura kubera iki?" : "e.g. Inspect Irish Potato leaves or fertilizer application advice"}
          value={purpose}
          onChangeText={setPurpose}
        />

        <Text style={styles.formLabel}>
          {lang === "rw" ? "Itariki n'isaha ubishakira (YYYY-MM-DD HH:MM)" : "Preferred Date & Time (YYYY-MM-DD HH:MM)"}
        </Text>
        <TextInput
          style={styles.formInput}
          value={meetingAt}
          onChangeText={setMeetingAt}
          placeholder="YYYY-MM-DD HH:MM"
        />

        <TouchableOpacity 
          style={[styles.formSubmitButton, (!assignedOfficer) && { backgroundColor: COLORS.textSecondary }]} 
          onPress={handleRequestMeeting}
          disabled={requesting || !assignedOfficer}
        >
          {requesting ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <Text style={styles.formSubmitButtonText}>
              {lang === "rw" ? "Saba Umubonano" : "Submit Request"}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Appointments History List */}
      <Text style={styles.sectionTitle}>
        📋 {lang === "rw" ? "Gahunda Zanjye z'Umubonano" : "My Appointments"}
      </Text>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ margin: SPACING.md }} />
      ) : meetings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {lang === "rw" ? "Nta gahunda y'umubonano ufite." : "No appointments scheduled."}
          </Text>
        </View>
      ) : (
        meetings.map((item: any) => {
          const dateStr = item.meeting_at ? new Date(item.meeting_at).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' }) : "N/A";
          const isApproved = item.status === "approved";
          return (
            <View key={item.id || item.created_at} style={styles.appointmentCard}>
              <View style={styles.appointmentHeader}>
                <Text style={styles.appointmentPurpose} numberOfLines={2}>
                  {item.purpose}
                </Text>
                <View style={[styles.statusBadge, { backgroundColor: isApproved ? COLORS.success : COLORS.warning }]}>
                  <Text style={styles.statusBadgeText}>
                    {isApproved 
                      ? (lang === "rw" ? "WEMEWE" : "APPROVED") 
                      : (lang === "rw" ? "URATEGEREJWE" : "PENDING")}
                  </Text>
                </View>
              </View>
              <Text style={styles.appointmentDate}>
                📅 {dateStr}
              </Text>
            </View>
          );
        })
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

// ================= 8. MARKETPLACE SCREEN =================
export const MarketplaceScreen = ({ navigation }: any) => {
  const { activeRecommendation } = useRecommendationStore();
  const [dealers, setDealers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  
  // Selection states
  const [buyFertilizer, setBuyFertilizer] = useState(true);
  const [buySeed, setBuySeed] = useState(true);
  const [buyPesticide, setBuyPesticide] = useState(true);

  // Selected dealer states
  const [fertilizerDealerId, setFertilizerDealerId] = useState<number | null>(null);
  const [seedDealerId, setSeedDealerId] = useState<number | null>(null);
  const [pesticideDealerId, setPesticideDealerId] = useState<number | null>(null);

  const [profile, setProfile] = useState<any>(null);
  const [dealerSearch, setDealerSearch] = useState("");

  useEffect(() => {
    const offlineProf = getCachedProfile();
    setProfile(offlineProf);
    fetchDealers(offlineProf?.district);
  }, []);

  const fetchDealers = async (districtName?: string) => {
    setLoading(true);
    try {
      const url = districtName ? `/api/v1/market/dealers?district=${districtName}` : "/api/v1/market/dealers";
      const res = await api.get(url);
      setDealers(res.data);
      if (res.data.length > 0) {
        const defaultDealerId = res.data[0].id;
        setFertilizerDealerId(defaultDealerId);
        setSeedDealerId(defaultDealerId);
        setPesticideDealerId(defaultDealerId);
      }
    } catch (e) {
      console.log("Offline mode: Loading mock local dealers.");
      // Fallback local mock dealer
      const mockDealers = [
        {
          id: 5,
          name: districtName ? `${districtName} Agro-Input Supply Cooperative` : "Musanze Agro-Input Supply Cooperative",
          phone: "+250780000005",
          email: "contact@local-agro.rw",
          district: districtName || "Musanze",
          address: "Main Market Street, Block 4",
          stocks: {
            "NPK": 2500.0,
            "DAP": 1800.0,
            "Urea": 1200.0,
            "Organic Manure": 5000.0,
            "Z607": 1500.0,
            "Kinigi": 1200.0,
            "CAB2": 1000.0,
            "Mancozeb": 300.0,
            "Cypermethrin": 150.0,
            "Propiconazole": 100.0
          }
        }
      ];
      setDealers(mockDealers);
      setFertilizerDealerId(5);
      setSeedDealerId(5);
      setPesticideDealerId(5);
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!activeRecommendation) return;

    if (!buyFertilizer && !buySeed && !buyPesticide) {
      Alert.alert("Error", "Please select at least one item to purchase.");
      return;
    }

    setPurchasing(true);
    try {
      const payload = {
        recommendation_id: activeRecommendation.id,
        fertilizer_dealer_id: buyFertilizer ? fertilizerDealerId : null,
        seed_dealer_id: buySeed ? seedDealerId : null,
        pesticide_dealer_id: buyPesticide ? pesticideDealerId : null
      };

      await api.post("/api/v1/market/order/split", payload);
      Alert.alert("Success", "Your split orders have been placed successfully!");
      navigation.navigate("FarmerOrders");
    } catch (e) {
      console.log("Offline mode: Queuing split order offline.");
      const offlineOrderPayload = {
        recommendation_id: activeRecommendation.id,
        fertilizer_dealer_id: buyFertilizer ? fertilizerDealerId : null,
        seed_dealer_id: buySeed ? seedDealerId : null,
        pesticide_dealer_id: buyPesticide ? pesticideDealerId : null,
        offline: true,
        created_at: new Date().toISOString()
      };
      queueOfflineAction("/api/v1/market/order/split", "POST", offlineOrderPayload);
      navigation.navigate("Dashboard");
    } finally {
      setLoading(false);
    }
  };

  if (!activeRecommendation) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>No active recommendation to buy from.</Text>
      </View>
    );
  }

  const land = activeRecommendation.land_size_ha;
  const fertQty = activeRecommendation.fertilizer_qty_kg_ha * land;
  const seedQty = 25.0 * land;
  const pestQty = activeRecommendation.pesticide_needed ? 2.0 * land : 0.0;

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>Marketplace Store</Text>
      <Text style={styles.calendarSubText}>District: {profile?.district || "Musanze"}</Text>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ margin: SPACING.lg }} />
      ) : dealers.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No agro-dealers found in your district.</Text>
        </View>
      ) : (
        <View>
          <Text style={styles.sectionTitle}>Select Inputs to Purchase</Text>

          {dealers.length > 5 && (
            <TextInput
              style={styles.searchInput}
              placeholder="Search dealer by name or address..."
              value={dealerSearch}
              onChangeText={setDealerSearch}
              autoCapitalize="none"
            />
          )}

          {/* Fertilizer Card */}
          {activeRecommendation.fertilizer_type !== "None" && fertQty > 0 && (
            <View style={styles.historyCard}>
              <View style={styles.recItemHeader}>
                <TouchableOpacity 
                  style={{ flexDirection: "row", alignItems: "center" }}
                  onPress={() => setBuyFertilizer(!buyFertilizer)}
                >
                  <Text style={{ fontSize: 20, marginRight: 8 }}>{buyFertilizer ? "☑️" : "⬜"}</Text>
                  <View>
                    <Text style={styles.historyCardTitle}>{activeRecommendation.fertilizer_type} Fertilizer</Text>
                    <Text style={styles.historyCardDetail}>Quantity: {fertQty.toFixed(1)} kg</Text>
                  </View>
                </TouchableOpacity>
              </View>
              {buyFertilizer && (
                <View style={{ marginTop: SPACING.sm, borderTopWidth: 0.5, borderColor: COLORS.border, paddingTop: SPACING.sm }}>
                  <Text style={styles.label}>Select Local Agro-Dealer</Text>
                  {dealers.filter(d => d.name.toLowerCase().includes(dealerSearch.toLowerCase()) || d.address.toLowerCase().includes(dealerSearch.toLowerCase())).map((d) => {
                    const stockVal = d.stocks?.[activeRecommendation.fertilizer_type];
                    const stockStr = stockVal !== undefined ? `${stockVal} kg available` : "Out of Stock";
                    return (
                      <TouchableOpacity 
                        key={d.id} 
                        style={[styles.roleCard, fertilizerDealerId === d.id && styles.roleCardActive, { marginVertical: 4, width: "100%", height: 54, paddingVertical: 4 }]}
                        onPress={() => setFertilizerDealerId(d.id)}
                      >
                        <Text style={[styles.roleText, fertilizerDealerId === d.id && styles.roleTextActive, { textAlign: "center" }]}>
                          🏪 {d.name} ({d.address}){"\n"}
                          <Text style={{ fontSize: 11, fontWeight: "normal", color: fertilizerDealerId === d.id ? COLORS.white : COLORS.textSecondary }}>
                            Stock: {stockStr}
                          </Text>
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {/* Seed Card */}
          {activeRecommendation.seed_variety !== "None" && seedQty > 0 && (
            <View style={styles.historyCard}>
              <View style={styles.recItemHeader}>
                <TouchableOpacity 
                  style={{ flexDirection: "row", alignItems: "center" }}
                  onPress={() => setBuySeed(!buySeed)}
                >
                  <Text style={{ fontSize: 20, marginRight: 8 }}>{buySeed ? "☑️" : "⬜"}</Text>
                  <View>
                    <Text style={styles.historyCardTitle}>{activeRecommendation.seed_variety} Seeds</Text>
                    <Text style={styles.historyCardDetail}>Quantity: {seedQty.toFixed(1)} kg</Text>
                  </View>
                </TouchableOpacity>
              </View>
              {buySeed && (
                <View style={{ marginTop: SPACING.sm, borderTopWidth: 0.5, borderColor: COLORS.border, paddingTop: SPACING.sm }}>
                  <Text style={styles.label}>Select Local Agro-Dealer</Text>
                  {dealers.filter(d => d.name.toLowerCase().includes(dealerSearch.toLowerCase()) || d.address.toLowerCase().includes(dealerSearch.toLowerCase())).map((d) => {
                    const stockVal = d.stocks?.[activeRecommendation.seed_variety];
                    const stockStr = stockVal !== undefined ? `${stockVal} kg available` : "Out of Stock";
                    return (
                      <TouchableOpacity 
                        key={d.id} 
                        style={[styles.roleCard, seedDealerId === d.id && styles.roleCardActive, { marginVertical: 4, width: "100%", height: 54, paddingVertical: 4 }]}
                        onPress={() => setSeedDealerId(d.id)}
                      >
                        <Text style={[styles.roleText, seedDealerId === d.id && styles.roleTextActive, { textAlign: "center" }]}>
                          🏪 {d.name} ({d.address}){"\n"}
                          <Text style={{ fontSize: 11, fontWeight: "normal", color: seedDealerId === d.id ? COLORS.white : COLORS.textSecondary }}>
                            Stock: {stockStr}
                          </Text>
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {/* Pesticide Card */}
          {activeRecommendation.pesticide_needed && pestQty > 0 && (
            <View style={styles.historyCard}>
              <View style={styles.recItemHeader}>
                <TouchableOpacity 
                  style={{ flexDirection: "row", alignItems: "center" }}
                  onPress={() => setBuyPesticide(!buyPesticide)}
                >
                  <Text style={{ fontSize: 20, marginRight: 8 }}>{buyPesticide ? "☑️" : "⬜"}</Text>
                  <View>
                    <Text style={styles.historyCardTitle}>{activeRecommendation.pesticide_type} Pesticide</Text>
                    <Text style={styles.historyCardDetail}>Quantity: {pestQty.toFixed(1)} L</Text>
                  </View>
                </TouchableOpacity>
              </View>
              {buyPesticide && (
                <View style={{ marginTop: SPACING.sm, borderTopWidth: 0.5, borderColor: COLORS.border, paddingTop: SPACING.sm }}>
                  <Text style={styles.label}>Select Local Agro-Dealer</Text>
                  {dealers.filter(d => d.name.toLowerCase().includes(dealerSearch.toLowerCase()) || d.address.toLowerCase().includes(dealerSearch.toLowerCase())).map((d) => {
                    const stockVal = d.stocks?.[activeRecommendation.pesticide_type || "None"];
                    const stockStr = stockVal !== undefined ? `${stockVal} L available` : "Out of Stock";
                    return (
                      <TouchableOpacity 
                        key={d.id} 
                        style={[styles.roleCard, pesticideDealerId === d.id && styles.roleCardActive, { marginVertical: 4, width: "100%", height: 54, paddingVertical: 4 }]}
                        onPress={() => setPesticideDealerId(d.id)}
                      >
                        <Text style={[styles.roleText, pesticideDealerId === d.id && styles.roleTextActive, { textAlign: "center" }]}>
                          🏪 {d.name} ({d.address}){"\n"}
                          <Text style={{ fontSize: 11, fontWeight: "normal", color: pesticideDealerId === d.id ? COLORS.white : COLORS.textSecondary }}>
                            Stock: {stockStr}
                          </Text>
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          <TouchableOpacity 
            style={[styles.primaryButton, { marginTop: SPACING.md }]} 
            onPress={handlePlaceOrder}
            disabled={purchasing}
          >
            {purchasing ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>💳 Place Order ({
              [buyFertilizer, buySeed, buyPesticide].filter(Boolean).length
            } Items)</Text>}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

// ================= 9. FARMER ORDERS SCREEN =================
export const FarmerOrdersScreen = () => {
  const { lang } = useTranslation();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/market/orders");
      setOrders(res.data);
    } catch (e) {
      console.log("Offline mode: Loading mock orders.");
      setOrders([
        {
          id: 1001,
          recommendation_id: 1,
          dealer: { name: "Musanze Agro-Input Supply Cooperative", phone: "+250780000005" },
          items: { fertilizer_type: "NPK", fertilizer_qty_kg: 120.0, total_cost_rwf: 132000.0 },
          status: "pending",
          created_at: new Date().toISOString()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReceipt = async (orderId: number) => {
    Alert.alert(
      lang === "en" ? "Confirm Receipt" : "Emeza ko wabibonye",
      lang === "en" 
        ? "Are you sure you have received these inputs from the dealer? This will mark the order as fulfilled." 
        : "Emeza ko wamaze guhabwa izi nyongeramusaruro n'umucuruzi. Ibi bizarangiza gahunda yo kugura.",
      [
        {
          text: lang === "en" ? "Cancel" : "Kureke",
          style: "cancel"
        },
        {
          text: lang === "en" ? "Confirm" : "Kemeza",
          onPress: async () => {
            try {
              await api.post(`/api/v1/market/orders/${orderId}/receive`);
              Alert.alert(
                lang === "en" ? "Success" : "Byagenze neza",
                lang === "en" ? "Inputs receipt confirmed. Order fulfilled!" : "Umutekano wo kwakira inyongeramusaruro wemejwe!"
              );
              fetchOrders();
            } catch (err: any) {
              Alert.alert(
                lang === "en" ? "Error" : "Ikosa",
                err.response?.data?.detail || (lang === "en" ? "Failed to confirm receipt" : "Ntibyashobotse kwemeza kwakira")
              );
            }
          }
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.screenTitle}>
        {lang === "en" ? "My Orders" : "Ibyatumijwe byanjye"}
      </Text>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ margin: SPACING.lg }} />
      ) : orders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            {lang === "en" ? "You haven't placed any orders yet." : "Ntabwo uragura inyongeramusaruro na rimwe."}
          </Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.historyCard}>
              <View style={styles.recItemHeader}>
                <Text style={styles.historyCardTitle}>Order #{item.id}</Text>
                <View style={[styles.statusBadge, { backgroundColor: item.status === "fulfilled" ? COLORS.success : COLORS.warning }]}>
                  <Text style={styles.statusBadgeText}>
                    {item.status === "pending" 
                      ? (lang === "en" ? "PENDING" : "BIRATEGEREJE") 
                      : item.status === "confirmed" 
                        ? (lang === "en" ? "CONFIRMED" : "BYAMEZWE") 
                        : item.status === "fulfilled"
                          ? (lang === "en" ? "FULFILLED" : "BYATANZWE")
                          : (lang === "en" ? "REJECTED" : "BYASANZWE")
                    }
                  </Text>
                </View>
              </View>
              <Text style={styles.historyCardDetail}>
                {lang === "en" ? "Agro-Dealer" : "Umucuruzi"}: {item.dealer?.name || "Local Dealer"}
              </Text>
              <Text style={styles.historyCardDetail}>
                {lang === "en" ? "Contact" : "Telefone"}: {item.dealer?.phone || "N/A"}
              </Text>
              <View style={{ marginTop: 8, borderTopWidth: 0.5, borderColor: COLORS.border, paddingTop: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: COLORS.textPrimary }}>
                  {lang === "en" ? "Purchased Items:" : "Inyongeramusaruro zaguzwe:"}
                </Text>
                {item.items.fertilizer_type && (
                  <Text style={styles.historyCardDetail}>• {item.items.fertilizer_type} ({item.items.fertilizer_qty_kg} kg)</Text>
                )}
                {item.items.seed_variety && (
                  <Text style={styles.historyCardDetail}>• {item.items.seed_variety} seeds ({item.items.seed_qty_kg} kg)</Text>
                )}
                {item.items.pesticide_type && item.items.pesticide_type !== "None" && (
                  <Text style={styles.historyCardDetail}>• {item.items.pesticide_type} pesticide ({item.items.pesticide_qty} L)</Text>
                )}
                <Text style={{ fontSize: 14, fontWeight: "bold", color: COLORS.primary, marginTop: 4 }}>
                  {lang === "en" ? "Total Cost" : "Ikiguzi cyose"}: {item.items.total_cost_rwf?.toLocaleString() || "0"} RWF
                </Text>
              </View>

              {item.status !== "fulfilled" && (
                <TouchableOpacity
                  style={[styles.primaryButton, { marginTop: 10, height: 38, minHeight: 38 }]}
                  onPress={() => handleConfirmReceipt(item.id)}
                >
                  <Text style={styles.primaryButtonText}>
                    {lang === "en" ? "Confirm Inputs Received" : "Emeza ko wabibonye"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}
    </View>
  );
};

// ================= STYLES =================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: SPACING.md,
  },
  scrollContainer: {
    flexGrow: 1,
    padding: SPACING.md,
    backgroundColor: COLORS.background,
  },
  dashboardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 35,
    marginBottom: SPACING.md,
  },
  welcomeText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  nameText: {
    fontSize: 22,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  notiBadge: {
    backgroundColor: COLORS.white,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: BORDER_RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.light,
  },
  notiBadgeText: {
    fontSize: 13,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  weatherCard: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.card,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOWS.medium,
  },
  weatherTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "bold",
  },
  weatherTemp: {
    color: COLORS.white,
    fontSize: 32,
    fontWeight: "bold",
    marginVertical: SPACING.xs,
  },
  weatherDesc: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 13,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginVertical: SPACING.sm,
  },
  menuGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: SPACING.md,
  },
  menuCard: {
    width: "48%",
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.card,
    padding: SPACING.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.sm,
    minHeight: 100,
    ...SHADOWS.light,
  },
  menuEmoji: {
    fontSize: 30,
    marginBottom: SPACING.xs,
  },
  menuLabel: {
    fontSize: 13,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    textAlign: "center",
  },
  flexRowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: SPACING.sm,
  },
  viewAllText: {
    color: COLORS.primary,
    fontWeight: "bold",
    fontSize: 14,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.card,
    padding: SPACING.lg,
    alignItems: "center",
    ...SHADOWS.light,
  },
  emptyText: {
    color: COLORS.textSecondary,
    textAlign: "center",
    marginBottom: SPACING.md,
    fontSize: 14,
  },
  recItemCard: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.card,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    ...SHADOWS.light,
  },
  recItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: SPACING.xs,
  },
  recItemTitle: {
    fontWeight: "bold",
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  recItemDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  recItemDetails: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
    textAlign: "center",
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
    marginTop: SPACING.sm,
  },
  input: {
    height: 48,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
    marginBottom: SPACING.md,
    minHeight: 48,
  },
  gridRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    marginBottom: SPACING.xs,
  },
  gridCard: {
    width: "47%",
    height: 44,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    alignItems: "center",
    justifyContent: "center",
    margin: "1.5%",
    minHeight: 44,
  },
  gridCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(45, 122, 58, 0.1)",
  },
  gridText: {
    color: COLORS.textPrimary,
    fontWeight: "500",
    fontSize: 14,
  },
  gridTextActive: {
    color: COLORS.primary,
    fontWeight: "bold",
  },
  primaryButton: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    ...SHADOWS.light,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "bold",
  },
  confidenceContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.white,
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.input,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  confidenceLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  confidenceBadge: {
    backgroundColor: COLORS.secondary,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  confidenceText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 12,
  },
  resultCard: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.card,
    padding: SPACING.md,
    borderTopWidth: 5,
    borderTopColor: COLORS.primary,
    ...SHADOWS.medium,
  },
  resultCardTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  resultRow: {
    marginBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: SPACING.sm,
  },
  resultLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textTransform: "uppercase",
    fontWeight: "bold",
    marginBottom: 4,
  },
  resultValue: {
    fontSize: 16,
    color: COLORS.textPrimary,
    fontWeight: "600",
  },
  resultFooter: {
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryButton: {
    height: 48,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginTop: SPACING.sm,
    ...SHADOWS.light,
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: "bold",
  },
  historyCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.sm,
    ...SHADOWS.light,
  },
  historyCardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  historyCardDetail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  budgetIndicatorCard: {
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    alignItems: "center",
    marginBottom: SPACING.md,
    ...SHADOWS.medium,
  },
  budgetGreen: {
    backgroundColor: "rgba(34, 197, 94, 0.15)",
    borderWidth: 1.5,
    borderColor: COLORS.success,
  },
  budgetRed: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderWidth: 1.5,
    borderColor: COLORS.error,
  },
  indicatorLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  indicatorValue: {
    fontSize: 26,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginVertical: 4,
  },
  indicatorStatus: {
    fontSize: 13,
    fontWeight: "bold",
    marginTop: 4,
    color: COLORS.textPrimary,
  },
  breakdownCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    ...SHADOWS.light,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: SPACING.xs,
    paddingVertical: SPACING.xs,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.border,
  },
  breakdownLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  breakdownVal: {
    fontSize: 14,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  calendarSubText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginBottom: SPACING.md,
  },
  calCard: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.sm,
    overflow: "hidden",
    ...SHADOWS.light,
  },
  calColorStrip: {
    width: 6,
  },
  calCardBody: {
    flex: 1,
    padding: SPACING.md,
  },
  calCardDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "bold",
  },
  calCardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginVertical: 2,
  },
  calCardDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  notiCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.sm,
    ...SHADOWS.light,
  },
  notiHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: SPACING.xs,
  },
  notiTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  notiDate: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  notiBody: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  dropdownTrigger: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    height: 48,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.input,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    ...SHADOWS.light,
  },
  dropdownTriggerText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: "bold",
  },
  dropdownTriggerArrow: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "bold",
  },
  dropdownContainer: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
    ...SHADOWS.medium,
  },
  searchInput: {
    height: 40,
    backgroundColor: "#f9f9f9",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.button,
    paddingHorizontal: SPACING.sm,
    fontSize: 14,
    marginBottom: SPACING.sm,
  },
  dropdownScroll: {
    maxHeight: 180,
  },
  gridCardMini: {
    width: "30.3%",
    height: 38,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    margin: "1.5%",
    minHeight: 38,
  },
  gridTextMini: {
    color: COLORS.textPrimary,
    fontWeight: "500",
    fontSize: 11,
    textAlign: "center",
  },
  roleCard: {
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.sm,
    minHeight: 44,
  },
  roleCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  roleText: {
    fontSize: 13,
    fontWeight: "bold",
    color: COLORS.textSecondary,
  },
  roleTextActive: {
    color: COLORS.white,
  },
  statusBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  statusBadgeText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 11,
  },
  statusCard: {
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.md,
    borderWidth: 1,
    ...SHADOWS.light,
  },
  statusCardOnline: {
    backgroundColor: "rgba(46, 204, 113, 0.05)",
    borderColor: "rgba(46, 204, 113, 0.2)",
  },
  statusCardOffline: {
    backgroundColor: "rgba(211, 84, 0, 0.05)",
    borderColor: "rgba(211, 84, 0, 0.2)",
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  statusPill: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  statusPillOnline: {
    backgroundColor: "#2ecc71",
  },
  statusPillOffline: {
    backgroundColor: "#e67e22",
  },
  statusPillText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "bold",
  },
  syncCountText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  formCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.md,
    ...SHADOWS.light,
  },
  formSectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  officerNameNotice: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
    fontWeight: "600",
  },
  formLabel: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: "600",
    marginBottom: 4,
  },
  formInput: {
    height: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    paddingHorizontal: SPACING.sm,
    marginBottom: SPACING.sm,
    fontSize: 14,
  },
  formSubmitButton: {
    backgroundColor: COLORS.primary,
    height: 40,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    marginTop: SPACING.xs,
  },
  formSubmitButtonText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 14,
  },
  appointmentCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.sm,
    ...SHADOWS.light,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  appointmentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  appointmentPurpose: {
    fontSize: 14,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  appointmentDate: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.lg,
  },
});
