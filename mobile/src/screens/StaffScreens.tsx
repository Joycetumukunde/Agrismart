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
import { useAuthStore } from "../store/useAuthStore";
import { COLORS, BORDER_RADIUS, SPACING, SHADOWS } from "../utils/theme";
import { api } from "../services/api";
import { useTranslation } from "../utils/i18n";

// =========================================================================
// ==================== I. EXTENSION OFFICER SCREENS =======================
// =========================================================================

// ================= 1. OFFICER HOME DASHBOARD =================
export const OfficerHomeScreen = ({ navigation }: any) => {
  const { t, lang } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchAssignedFarmers();
  }, []);

  const fetchAssignedFarmers = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/officer/farmers");
      setFarmers(res.data);
    } catch (e) {
      console.error(e);
      // SQLite Local fallback mock
      setFarmers([
        { id: 1, user_id: 1, full_name: "Jean Bosco Nshimiyimana", district: "Musanze", primary_crop: "Irish Potato", status: "green" },
        { id: 2, user_id: 2, full_name: "Marie Claire Umutoni", district: "Bugesera", primary_crop: "Sorghum", status: "amber" },
        { id: 3, user_id: 3, full_name: "Emmanuel Hakizimana", district: "Nyamagabe", primary_crop: "Beans", status: "gray" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFarmer = (farmer: any) => {
    navigation.navigate("FarmerDetail", { farmerId: farmer.user_id, fullName: farmer.full_name });
  };

  return (
    <View style={styles.container}>
      <View style={styles.dashboardHeader}>
        <View style={{ flex: 1, paddingRight: SPACING.sm }}>
          <Text style={styles.welcomeText}>{t("officer.title")}</Text>
          <Text style={styles.nameText}>{t("officer.role")}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBadge} onPress={logout}>
          <Text style={styles.logoutBadgeText}>{t("settings.logout")}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>{t("officer.assignedFarmers")}</Text>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ margin: SPACING.lg }} />
      ) : (
        <FlatList
          data={farmers}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => {
            const statusColor = item.status === "green" ? COLORS.success : (item.status === "amber" ? COLORS.warning : COLORS.textSecondary);
            const statusLabel = item.status === "green" ? t("officer.done") : (item.status === "amber" ? t("officer.pending") : t("officer.inactive"));
            return (
              <TouchableOpacity style={styles.farmerCard} onPress={() => handleSelectFarmer(item)}>
                <View style={styles.recItemHeader}>
                  <Text style={styles.farmerCardName}>{item.full_name}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
                    <Text style={styles.statusBadgeText}>{statusLabel}</Text>
                  </View>
                </View>
                <Text style={styles.farmerCardDetail}>{t("officer.district")}: {item.district} | {t("officer.crop")}: {item.primary_crop}</Text>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};

// ================= 2. FARMER DETAIL SCREEN =================
export const FarmerDetailScreen = ({ route, navigation }: any) => {
  const { t, lang } = useTranslation();
  const { farmerId, fullName } = route.params;
  const [profile, setProfile] = useState<any>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [flags, setFlags] = useState<any[]>([]);
  const [resolutionNotes, setResolutionNotes] = useState<{[key: number]: string}>({});
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadFarmerProfile();
  }, [farmerId]);

  const loadFarmerProfile = async () => {
    setLoading(true);
    try {
      const pRes = await api.get(`/api/v1/officer/farmers/${farmerId}`);
      setProfile(pRes.data);

      const rRes = await api.get(`/api/v1/officer/farmers/${farmerId}/recommendations`);
      setRecommendations(rRes.data);

      const fRes = await api.get(`/api/v1/officer/farmers/${farmerId}/flags`);
      setFlags(fRes.data);
    } catch (e) {
      console.error(e);
      // SQLite Local fallback mock
      setProfile({
        full_name: fullName,
        district: "Musanze",
        land_size_ha: 1.2,
        soil_type: "Volcanic",
        primary_crop: "Irish Potato",
        farming_experience_years: 15
      });
      setRecommendations([
        { id: 10, crop_type: "Irish Potato", season: "Season A", fertilizer_type: "NPK", fertilizer_qty_kg_ha: 150.0, seed_variety: "Kinigi", confidence_score: 0.96, created_at: new Date().toISOString() }
      ]);
      setFlags([]);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveFlag = async (issueId: number) => {
    const note = resolutionNotes[issueId] || "";
    if (!note.trim()) {
      Alert.alert(
        lang === "en" ? "Required" : "Itegeko", 
        lang === "en" ? "Please enter resolution notes." : "Nyamuneka andika inyunganizi y'ikibazo."
      );
      return;
    }
    setResolvingId(issueId);
    try {
      await api.put(`/api/v1/officer/flagged-issues/${issueId}/resolve`, { admin_note: note });
      Alert.alert(
        lang === "en" ? "Resolved" : "Byarakemutse", 
        lang === "en" ? "Alert resolved successfully!" : "Ikibazo cyakemutse neza!"
      );
      // Reload flags
      const fRes = await api.get(`/api/v1/officer/farmers/${farmerId}/flags`);
      setFlags(fRes.data);
    } catch (e) {
      console.error(e);
      Alert.alert("Error", lang === "en" ? "Failed to resolve alert." : "Ntibyakunze gukemura ikibazo.");
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.screenTitle}>{fullName}</Text>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} />
      ) : (
        <View>
          {/* Profile Card */}
          <View style={styles.profileCard}>
            <Text style={styles.profileTitle}>{t("profileSetup.title")}</Text>
            <View style={styles.profileRow}><Text style={styles.profileLabel}>{t("officer.district")}</Text><Text style={styles.profileVal}>{profile?.district}</Text></View>
            <View style={styles.profileRow}><Text style={styles.profileLabel}>{t("profileSetup.landSize")}</Text><Text style={styles.profileVal}>{profile?.land_size_ha} Ha</Text></View>
            <View style={styles.profileRow}><Text style={styles.profileLabel}>{t("profileSetup.soilType")}</Text><Text style={styles.profileVal}>{profile?.soil_type}</Text></View>
            <View style={styles.profileRow}><Text style={styles.profileLabel}>{t("profileSetup.primaryCrop")}</Text><Text style={styles.profileVal}>{profile?.primary_crop}</Text></View>
            <View style={styles.profileRow}><Text style={styles.profileLabel}>{t("profileSetup.experience")}</Text><Text style={styles.profileVal}>{profile?.farming_experience_years} {lang === "en" ? "Years" : "Imyaka"}</Text></View>
          </View>

          {/* Action Row */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.primaryButtonHalf} onPress={() => navigation.navigate("FieldNotes", { farmerId, fullName })}>
              <Text style={styles.primaryButtonText}>📝 {t("officer.notes")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButtonHalf} onPress={() => navigation.navigate("FlagIssue", { farmerId, fullName })}>
              <Text style={styles.secondaryButtonText}>⚠️ {t("officer.flagIssue")}</Text>
            </TouchableOpacity>
          </View>

          {/* Recommendations history */}
          <Text style={styles.sectionTitle}>{t("officer.recHistory")}</Text>
          {recommendations.map((item) => (
            <TouchableOpacity key={item.id} style={styles.recItemCard} onPress={() => navigation.navigate("ReviewRecommendation", { recommendation: item, fullName })}>
              <View style={styles.recItemHeader}>
                <Text style={styles.recItemTitle}>{item.crop_type} ({item.season})</Text>
                <Text style={styles.recItemDate}>{new Date(item.created_at).toLocaleDateString("en-GB")}</Text>
              </View>
              <Text style={styles.recItemDetails}>{lang === "en" ? "Fertilizer: " : "Ifumbire: "}{item.fertilizer_qty_kg_ha} kg {lang === "en" ? "of" : "kuri"} {item.fertilizer_type}</Text>
              <Text style={styles.recItemDetails}>{lang === "en" ? "Seeds: " : "Imbuto: "}{item.seed_variety}</Text>
              <Text style={styles.tapReviewText}>{t("officer.tapReview")}</Text>
            </TouchableOpacity>
          ))}

          {/* Flagged Alerts Section */}
          <Text style={styles.sectionTitle}>{lang === "en" ? "Flagged Alerts & Resolutions" : "Ibibazo & Inyunganizi Bikemutse"}</Text>
          {flags.length === 0 ? (
            <Text style={{ fontStyle: "italic", color: "#888", marginHorizontal: 16, marginVertical: 10 }}>
              {lang === "en" ? "No flagged alerts for this farmer." : "Nta bibazo byagaragaye kuri uyu muhinzi."}
            </Text>
          ) : (
            flags.map((item) => (
              <View key={item.id} style={styles.alertCard}>
                <View style={styles.alertHeader}>
                  <Text style={styles.alertCategory}>{item.category}</Text>
                  <Text style={[styles.alertStatus, item.status === "resolved" ? styles.statusResolved : styles.statusOpen]}>
                    {item.status.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.alertDesc}>{item.description}</Text>
                
                {item.status === "open" ? (
                  <View style={styles.resolveForm}>
                    <TextInput
                      style={styles.resolveInput}
                      placeholder={lang === "en" ? "Enter resolution notes..." : "Andika inyunganizi..."}
                      value={resolutionNotes[item.id] || ""}
                      onChangeText={(txt) => setResolutionNotes({ ...resolutionNotes, [item.id]: txt })}
                      multiline
                    />
                    <TouchableOpacity 
                      style={styles.resolveBtn} 
                      onPress={() => handleResolveFlag(item.id)}
                      disabled={resolvingId === item.id}
                    >
                      {resolvingId === item.id ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.resolveBtnText}>✓ {lang === "en" ? "Resolve & Close Alert" : "Kemeza ikibazo"}</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.resolvedInfo}>
                    <Text style={styles.resolvedTitle}>✓ {lang === "en" ? "Resolved Alert" : "Ikibazo cyakemutse"}</Text>
                    {item.resolved_by_name && (
                      <Text style={styles.resolverName}>
                        <strong>{lang === "en" ? "Resolved by: " : "Gikemuwe na: "}</strong>{item.resolved_by_name}
                      </Text>
                    )}
                    <Text style={styles.resolutionNote}>{item.admin_note}</Text>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

// ================= 3. REVIEW RECOMMENDATION SCREEN =================
export const ReviewRecommendationScreen = ({ route, navigation }: any) => {
  const { t, lang } = useTranslation();
  const { recommendation, fullName } = route.params;
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const handleValidate = async (status: "approved" | "needs_review") => {
    setLoading(true);
    try {
      await api.post(`/api/v1/officer/recommendations/${recommendation.id}/validate`, {
        status: status,
        note: note ? note.trim() : null
      });
      Alert.alert(
        lang === "en" ? "Success" : "Byagenze neza",
        status === "approved" 
          ? (lang === "en" ? "Recommendation validated successfully!" : "Inama yemejwe neza!") 
          : (lang === "en" ? "Recommendation flagged for review." : "Inama yoherejwe gusuzumwa.")
      );
      navigation.goBack();
    } catch (e) {
      console.error(e);
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{t("officer.tapReview")}</Text>
      
      <View style={styles.reviewSpecCard}>
        <Text style={styles.specTitle}>{recommendation.crop_type} for {fullName}</Text>
        <Text style={styles.specLabel}>{lang === "en" ? "Fertilizer: " : "Ifumbire: "}{recommendation.fertilizer_qty_kg_ha} kg {recommendation.fertilizer_type}</Text>
        <Text style={styles.specLabel}>{lang === "en" ? "Seed Variety: " : "Imbuto y'Indobanure: "}{recommendation.seed_variety}</Text>
        <Text style={styles.specLabel}>{lang === "en" ? "Pesticide: " : "Umuti w'ibyonnyi: "}{recommendation.pesticide_type || (lang === "en" ? "None" : "Ntawuhari")}</Text>
      </View>

      <Text style={styles.label}>{t("officer.validationNotes")}</Text>
      <TextInput
        style={[styles.input, { height: 80 }]}
        placeholder={t("officer.validationNotes")}
        value={note}
        onChangeText={setNote}
        multiline
      />

      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.primaryButtonHalf} onPress={() => handleValidate("approved")} disabled={loading}>
          <Text style={styles.primaryButtonText}>✓ {t("officer.approve")}</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.redButtonHalf} onPress={() => handleValidate("needs_review")} disabled={loading}>
          <Text style={styles.primaryButtonText}>⚠️ {t("officer.flagReview")}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

// ================= 4. FIELD NOTES SCREEN =================
export const FieldNotesScreen = ({ route }: any) => {
  const { t, lang } = useTranslation();
  const { farmerId, fullName } = route.params;
  const [note, setNote] = useState("");
  const [notesList, setNotesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchNotes();
  }, [farmerId]);

  const fetchNotes = async () => {
    try {
      const res = await api.get(`/api/v1/officer/farmers/${farmerId}/notes`);
      setNotesList(res.data);
    } catch (e) {
      setNotesList([
        { id: 1, note_text: "Spoke with farmer. They noticed signs of dry leaves on Maize.", created_at: new Date().toISOString() }
      ]);
    }
  };

  const handleAddNote = async () => {
    if (!note) return;
    setLoading(true);
    try {
      const res = await api.post(`/api/v1/officer/farmers/${farmerId}/notes`, { note_text: note });
      setNotesList([res.data, ...notesList]);
      setNote("");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.screenTitle}>{t("officer.notes")}: {fullName}</Text>
      
      <View style={styles.inputArea}>
        <TextInput
          style={styles.chatInput}
          placeholder={t("officer.addNote")}
          value={note}
          onChangeText={setNote}
        />
        <TouchableOpacity style={styles.sendButton} onPress={handleAddNote} disabled={loading}>
          <Text style={styles.sendButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={notesList}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.historyCard}>
            <Text style={styles.noteDate}>{new Date(item.created_at).toLocaleDateString("en-GB")}</Text>
            <Text style={styles.noteBody}>{item.note_text}</Text>
          </View>
        )}
      />
    </View>
  );
};

// ================= 5. FLAG ISSUE SCREEN =================
export const FlagIssueScreen = ({ route, navigation }: any) => {
  const { t, lang } = useTranslation();
  const { farmerId, fullName } = route.params;
  const [category, setCategory] = useState("Crop Disease");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFlagIssue = async () => {
    if (!description) return;
    setLoading(true);
    try {
      await api.post("/api/v1/officer/farmers/flags", {
        farmer_id: farmerId,
        category: category,
        description: description
      });
      Alert.alert(
        lang === "en" ? "Flagged" : "Byoherejwe", 
        lang === "en" ? "Issue submitted successfully to the administrator." : "Ikibazo cyoherejwe neza ku muyobozi w'ikoranabuhanga."
      );
      navigation.goBack();
    } catch (e) {
      console.error(e);
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{t("officer.flagAlert")}: {fullName}</Text>
      
      <Text style={styles.label}>{t("officer.category")}</Text>
      <View style={styles.gridRow}>
        {["Crop Disease", "Fertilizer Shortage", "Dealer Out of Stock", "Weather Damage"].map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.gridCard, category === cat && styles.gridCardActive]}
            onPress={() => setCategory(cat)}
          >
            <Text style={[styles.gridText, category === cat && styles.gridTextActive]}>
              {cat === "Crop Disease"
                ? (lang === "en" ? "Crop Disease" : "Indwara y'Ibihingwa")
                : cat === "Fertilizer Shortage"
                ? (lang === "en" ? "Fertilizer Shortage" : "Ike cy'Ifumbire")
                : cat === "Dealer Out of Stock"
                ? (lang === "en" ? "Dealer Out of Stock" : "Umucuruzi nta fumbire afite")
                : (lang === "en" ? "Weather Damage" : "Kwangirika kubera Ikirere")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>{t("officer.desc")}</Text>
      <TextInput
        style={[styles.input, { height: 100 }]}
        placeholder={t("officer.provideDesc")}
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <TouchableOpacity style={styles.primaryButton} onPress={handleFlagIssue} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{t("officer.submitAdmin")}</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
};


// =========================================================================
// ==================== II. AGRO-DEALER SCREENS ===========================
// =========================================================================

// ================= 6. DEALER HOME DASHBOARD =================
export const DealerHomeScreen = ({ navigation }: any) => {
  const { t, lang } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [stats, setStats] = useState({ pending: 0, fulfilled: 0 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      try {
        const res = await api.get("/api/v1/dealer/orders");
        const orders = res.data;
        const pendingCount = orders.filter((o: any) => o.status === "pending" || o.status === "confirmed").length;
        const fulfilledCount = orders.filter((o: any) => o.status === "fulfilled").length;
        setStats({ pending: pendingCount, fulfilled: fulfilledCount });
      } catch (e) {
        setStats({ pending: 4, fulfilled: 12 }); // fallback mock
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.dashboardHeader}>
        <View style={{ flex: 1, paddingRight: SPACING.sm }}>
          <Text style={styles.welcomeText}>{t("dealer.title")}</Text>
          <Text style={styles.nameText} numberOfLines={1}>{user?.fullName || t("dealer.role")}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBadge} onPress={logout}>
          <Text style={styles.logoutBadgeText}>{t("settings.logout")}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>{lang === "en" ? "Overview" : "Ibirambuye"}</Text>
      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ margin: SPACING.md }} />
      ) : (
        <View style={styles.actionRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{stats.pending}</Text>
            <Text style={styles.statLabel}>{t("dealer.statsPending")}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{stats.fulfilled}</Text>
            <Text style={styles.statLabel}>{t("dealer.statsFulfilled")}</Text>
          </View>
        </View>
      )}

      <Text style={styles.sectionTitle}>{t("dealer.quickAccess")}</Text>
      <View style={styles.menuGrid}>
        <TouchableOpacity style={styles.menuCard} onPress={() => navigation.navigate("OrderList")}>
          <Text style={styles.menuEmoji}>📦</Text>
          <Text style={styles.menuLabel}>{t("dealer.ordersList")}</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.menuCard} onPress={() => navigation.navigate("StockManagement")}>
          <Text style={styles.menuEmoji}>🌾</Text>
          <Text style={styles.menuLabel}>{t("dealer.stockMgmt")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ================= 7. ORDER LIST SCREEN =================
export const OrderListScreen = ({ navigation }: any) => {
  const { t, lang } = useTranslation();
  const [orders, setOrders] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"pending" | "fulfilled">("pending");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/dealer/orders");
      setOrders(res.data);
    } catch (e) {
      setOrders([
        { id: 101, farmer_name: "Jean Bosco Nshimiyimana", status: "pending", items: { fertilizer_type: "NPK", fertilizer_qty_kg: 150, seed_variety: "Kinigi" }, created_at: new Date().toISOString() }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId: number, status: "confirmed" | "fulfilled" | "rejected") => {
    try {
      await api.put(`/api/v1/dealer/orders/${orderId}/status`, { status });
      Alert.alert(
        lang === "en" ? "Success" : "Byagenze neza",
        lang === "en" ? `Order status updated to ${status}!` : `Imiterere y'ibyo watumije yahindutse kuba ${status}!`
      );
      fetchOrders();
    } catch (e) {
      // Offline fallback mock update
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
    }
  };

  const filteredOrders = orders.filter(o => {
    if (activeTab === "pending") {
      return o.status === "pending" || o.status === "confirmed";
    } else {
      return o.status === "fulfilled";
    }
  });

  return (
    <View style={styles.container}>
      <Text style={styles.screenTitle}>
        {lang === "en" ? "Agro-Dealer Orders" : "Ibyatumijwe by'Umucuruzi"}
      </Text>
      
      {/* Tabs Selector */}
      <View style={{ flexDirection: "row", marginBottom: 12, backgroundColor: "#eee", borderRadius: 8, padding: 2 }}>
        <TouchableOpacity 
          style={{ flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: activeTab === "pending" ? COLORS.primary : "transparent", borderRadius: 6 }}
          onPress={() => setActiveTab("pending")}
        >
          <Text style={{ fontWeight: "bold", color: activeTab === "pending" ? COLORS.white : COLORS.textSecondary }}>
            {lang === "en" ? "Pending Orders" : "Ibitaremezwa"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={{ flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: activeTab === "fulfilled" ? COLORS.primary : "transparent", borderRadius: 6 }}
          onPress={() => setActiveTab("fulfilled")}
        >
          <Text style={{ fontWeight: "bold", color: activeTab === "fulfilled" ? COLORS.white : COLORS.textSecondary }}>
            {lang === "en" ? "Fulfilled Orders" : "Ibyatanzwe"}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id.toString()}
          ListEmptyComponent={() => (
            <Text style={{ textAlign: "center", color: COLORS.textSecondary, marginTop: 40, fontStyle: "italic" }}>
              {activeTab === "pending" 
                ? (lang === "en" ? "No pending orders found." : "Nta bicuruzwa bishya bisabwa bihari.") 
                : (lang === "en" ? "No fulfilled orders found." : "Nta bicuruzwa byatanzwe bihari.")
              }
            </Text>
          )}
          renderItem={({ item }) => (
            <View style={styles.historyCard}>
              <TouchableOpacity onPress={() => navigation.navigate("OrderDetail", { order: item })}>
                <View style={styles.recItemHeader}>
                  <Text style={styles.historyCardTitle}>Order #{item.id}</Text>
                  <Text style={[styles.statusBadgeText, { color: item.status === "pending" ? COLORS.warning : (item.status === "fulfilled" ? COLORS.success : COLORS.error) }]}>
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
                <Text style={styles.historyCardDetail}>
                  {lang === "en" ? "Farmer" : "Umuhinzi"}: {item.farmer_name || "Jean Bosco"}
                </Text>
                <Text style={styles.historyCardDetail}>
                  {lang === "en" ? "Inputs" : "Inyongeramusaruro"}: {item.items.fertilizer_type ? `${item.items.fertilizer_type} (${item.items.fertilizer_qty_kg}kg)` : ""}
                  {item.items.seed_variety ? ` + ${item.items.seed_variety} ${lang === "en" ? "seeds" : "imbuto"}` : ""}
                </Text>
              </TouchableOpacity>
              
              {item.status === "pending" && (
                <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 10, borderTopWidth: 1, borderTopColor: "#eee", paddingTop: 8 }}>
                  <TouchableOpacity 
                    style={{ paddingVertical: 6, paddingHorizontal: 12, backgroundColor: COLORS.primary, borderRadius: 4 }}
                    onPress={() => handleUpdateStatus(item.id, "fulfilled")}
                  >
                    <Text style={{ color: COLORS.white, fontWeight: "bold", fontSize: 13 }}>
                      {lang === "en" ? "Approve & Fulfill" : "Emeza kandi Ufashe"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={{ paddingVertical: 6, paddingHorizontal: 12, backgroundColor: "transparent", borderWidth: 1, borderColor: COLORS.error, borderRadius: 4 }}
                    onPress={() => handleUpdateStatus(item.id, "rejected")}
                  >
                    <Text style={{ color: COLORS.error, fontWeight: "bold", fontSize: 13 }}>
                      {lang === "en" ? "Ignore / Reject" : "Kureka / Kwanga"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        />
      )}
    </View>
  );
};

// ================= 8. ORDER DETAIL SCREEN =================
export const OrderDetailScreen = ({ route, navigation }: any) => {
  const { t, lang } = useTranslation();
  const { order } = route.params;
  const [loading, setLoading] = useState(false);

  const handleUpdateStatus = async (status: "confirmed" | "fulfilled" | "rejected") => {
    setLoading(true);
    try {
      await api.put(`/api/v1/dealer/orders/${order.id}/status`, { status });
      Alert.alert(
        lang === "en" ? "Success" : "Byagenze neza", 
        lang === "en" ? `Order marked as ${status} successfully!` : `Imiterere y'ibyo watumije yagizwe ${status} neza!`
      );
      navigation.goBack();
    } catch (e) {
      console.error(e);
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>
        {lang === "en" ? "Order" : "Ibyatumijwe"} #{order.id} {lang === "en" ? "Details" : "Ibirambuye"}
      </Text>
      
      <View style={styles.profileCard}>
        <Text style={styles.profileTitle}>{lang === "en" ? "Customer Request" : "Gusaba k'Umuhinzi"}</Text>
        <Text style={styles.label}>{lang === "en" ? "Farmer Name" : "Izina ry'Umuhinzi"}</Text>
        <Text style={styles.profileVal}>{order.farmer_name || "Jean Bosco Nshimiyimana"}</Text>
        
        <Text style={styles.label}>{lang === "en" ? "Farmer Phone" : "Telefone y'Umuhinzi"}</Text>
        <Text style={styles.profileVal}>{order.farmer_phone || "N/A"}</Text>
        
        <Text style={styles.label}>{lang === "en" ? "Fertilizer Required" : "Ifumbire Ikenewe"}</Text>
        <Text style={styles.profileVal}>{order.items.fertilizer_type} — {order.items.fertilizer_qty_kg} kg</Text>
        
        <Text style={styles.label}>{lang === "en" ? "Seed Variety Required" : "Imbuto Ikenewe"}</Text>
        <Text style={styles.profileVal}>{order.items.seed_variety} — 25 kg</Text>
      </View>

      <View style={styles.resultFooter}>
        <TouchableOpacity style={styles.primaryButton} onPress={() => handleUpdateStatus("fulfilled")} disabled={loading}>
          <Text style={styles.primaryButtonText}>🤝 {t("dealer.sellFulfill")}</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.secondaryButton, { borderColor: COLORS.error, marginTop: SPACING.sm }]} 
          onPress={() => handleUpdateStatus("rejected")} 
          disabled={loading}
        >
          <Text style={[styles.secondaryButtonText, { color: COLORS.error }]}>❌ {t("dealer.reject")}</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.secondaryButton} onPress={() => handleUpdateStatus("confirmed")} disabled={loading}>
          <Text style={styles.secondaryButtonText}>📦 {t("dealer.confirmStock")}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

// ================= 9. STOCK MANAGEMENT SCREEN =================
export const StockManagementScreen = () => {
  const { t, lang } = useTranslation();
  const [stocks, setStocks] = useState<any[]>([]);
  const [inputName, setInputName] = useState("NPK");
  const [qty, setQty] = useState("");
  const [loading, setLoading] = useState(false);

  const [inputSearch, setInputSearch] = useState("");
  const [showInputDropdown, setShowInputDropdown] = useState(false);

  const INPUT_OPTIONS = [
    // Fertilizers
    "NPK", "DAP", "Urea", "Organic Manure",
    // Seeds
    "Z607", "H628", "Pool 9A", "Kinigi", "Cruza", "Mabondo", "CAB2", "RWR1180", "Colta",
    "Nyamurunga", "Nzeli", "Gisha", "IS20724", "MH95", "RAB1", "Yunis", "WAT311", "Ceredo",
    "Kemb10", "Pekin", "Soya1", "Roma", "Assila", "Gloria", "Copenhagen", "Arabica",
    "Jackson", "Assam", "Clone 31", "RAB Selection",
    // Pesticides
    "Cypermethrin", "Mancozeb", "Propiconazole"
  ];

  useEffect(() => {
    fetchStock();
  }, []);

  const fetchStock = async () => {
    try {
      const res = await api.get("/api/v1/dealer/stock");
      setStocks(res.data);
    } catch (e) {
      setStocks([
        { id: 1, input_name: "NPK", quantity_available: 1500, unit: "kg" },
        { id: 2, input_name: "DAP", quantity_available: 1200, unit: "kg" },
        { id: 3, input_name: "Kinigi", quantity_available: 1000, unit: "kg" }
      ]);
    }
  };

  const handleUpdateStock = async () => {
    if (!qty) return;
    setLoading(true);
    try {
      const res = await api.put("/api/v1/dealer/stock", {
        input_name: inputName,
        quantity_available: parseFloat(qty),
        unit: inputName.includes("Cypermethrin") || inputName.includes("Propiconazole") || inputName.includes("Mancozeb") ? "L" : "kg"
      });
      fetchStock();
      setQty("");
      Alert.alert(
        lang === "en" ? "Success" : "Byagenze neza", 
        lang === "en" ? "Stock inventory updated!" : "Ububiko bw'inyongeramusaruro bwagizwe bushya!"
      );
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.screenTitle}>{t("dealer.stockMgmt")}</Text>
      
      <View style={styles.historyCard}>
        <Text style={styles.label}>{t("dealer.adjustStock")}</Text>
        <TouchableOpacity 
          style={styles.dropdownTrigger}
          onPress={() => setShowInputDropdown(!showInputDropdown)}
        >
          <Text style={styles.dropdownTriggerText}>
            🌾 {inputName || (lang === "en" ? "Choose Input..." : "Hitamo inyongeramusaruro...")}
          </Text>
          <Text style={styles.dropdownTriggerArrow}>
            {showInputDropdown ? "▲" : "▼"}
          </Text>
        </TouchableOpacity>

        {showInputDropdown && (
          <View style={styles.dropdownContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder={lang === "en" ? "Search inputs..." : "Shakisha inyongeramusaruro..."}
              value={inputSearch}
              onChangeText={setInputSearch}
              autoCapitalize="none"
            />
            <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
              <View style={styles.gridRow}>
                {INPUT_OPTIONS.filter(i => i.toLowerCase().includes(inputSearch.toLowerCase())).map((i) => (
                  <TouchableOpacity
                    key={i}
                    style={[styles.gridCardMini, inputName === i && styles.gridCardActive]}
                    onPress={() => {
                      setInputName(i);
                      setShowInputDropdown(false);
                      setInputSearch("");
                    }}
                  >
                    <Text style={[styles.gridTextMini, inputName === i && styles.gridTextActive]}>{i}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        <Text style={styles.label}>{t("dealer.qtyAvailable")}</Text>
        <TextInput
          style={styles.input}
          placeholder={lang === "en" ? "Quantity e.g. 1000" : "Ingano urugero: 1000"}
          value={qty}
          onChangeText={setQty}
          keyboardType="number-pad"
        />
        <TouchableOpacity style={styles.primaryButton} onPress={handleUpdateStock} disabled={loading}>
          <Text style={styles.primaryButtonText}>{t("dealer.updateStock")} ({inputName})</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={stocks}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.historyCard}>
            <View style={styles.recItemHeader}>
              <Text style={styles.historyCardTitle}>{item.input_name}</Text>
              <Text style={styles.historyCardTitle}>{item.quantity_available} {item.unit}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
};


// =========================================================================
// ==================== III. SHARED SETTINGS SCREEN ========================
// =========================================================================

// ================= 10. SETTINGS SCREEN =================
export const SettingsScreen = ({ navigation }: any) => {
  const { t, lang } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const updateLanguage = useAuthStore((state) => state.updateLanguage);
  const [notis, setNotis] = useState(true);

  const toggleLanguage = async (newLang: "en" | "rw") => {
    await updateLanguage(newLang);
    console.log("Language changed to:", newLang);
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{t("settings.title")}</Text>
      
      <View style={styles.profileCard}>
        <Text style={styles.profileTitle}>{user?.role === "farmer" ? t("profileSetup.step1") : t("settings.about")}</Text>
        {user?.fullName && (
          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>{lang === "en" ? "Full Name" : "Izina ryuzuye"}</Text>
            <Text style={styles.profileVal}>{user.fullName}</Text>
          </View>
        )}
        <View style={styles.profileRow}><Text style={styles.profileLabel}>{t("auth.enterPhone")}</Text><Text style={styles.profileVal}>{user?.phone}</Text></View>
        {user?.email && (
          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>Email</Text>
            <Text style={styles.profileVal}>{user.email}</Text>
          </View>
        )}
        <View style={styles.profileRow}><Text style={styles.profileLabel}>{t("auth.roleSelection")}</Text><Text style={styles.profileVal}>{user?.role.toUpperCase()}</Text></View>
      </View>

      <View style={styles.historyCard}>
        <Text style={styles.label}>{t("settings.language")}</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: SPACING.xs }}>
          <TouchableOpacity 
            style={[
              styles.roleCard, 
              lang === "en" && styles.roleCardActive,
              { flex: 1, marginRight: 8, height: 40, minHeight: 40 }
            ]}
            onPress={() => toggleLanguage("en")}
          >
            <Text style={[styles.roleText, lang === "en" && styles.roleTextActive]}>🇬🇧 English</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[
              styles.roleCard, 
              lang === "rw" && styles.roleCardActive,
              { flex: 1, marginLeft: 8, height: 40, minHeight: 40 }
            ]}
            onPress={() => toggleLanguage("rw")}
          >
            <Text style={[styles.roleText, lang === "rw" && styles.roleTextActive]}>🇷🇼 Kinyarwanda</Text>
          </TouchableOpacity>
        </View>
      </View>

      {user?.role === "farmer" && (
        <TouchableOpacity 
          style={[styles.primaryButton, { marginBottom: SPACING.md }]} 
          onPress={() => navigation.navigate("FarmerProfileSetup")}
        >
          <Text style={styles.primaryButtonText}>✏️ {t("profileSetup.title")}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity 
        style={[styles.primaryButton, { marginBottom: SPACING.md, backgroundColor: COLORS.secondary }]} 
        onPress={() => navigation.navigate("ChangePin")}
      >
        <Text style={styles.primaryButtonText}>🔑 {t("settings.language") === "App Language" ? "Change Security PIN" : "Guhindura PIN y'umutekano"}</Text>
      </TouchableOpacity>

      <View style={styles.historyCard}>
        <View style={styles.recItemHeader}>
          <Text style={styles.label}>{notis ? t("settings.pushOn") : t("settings.pushOff")}</Text>
          <Switch value={notis} onValueChange={setNotis} trackColor={{ true: COLORS.primary }} />
        </View>
      </View>

      <View style={styles.historyCard}>
        <Text style={styles.label}>{lang === "en" ? "App Support & Help" : "Ubufasha & Gukemura Ibibazo"}</Text>
        <Text style={styles.noteBody}>
          {lang === "en" 
            ? "Facing any issues or challenges? Contact the system administrator for assistance:" 
            : "Ufite ikibazo cyangwa inyunganizi? Twandikire kuri izi nimero zigufasha:"}
        </Text>
        <View style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: "bold", color: COLORS.textPrimary }}>
            👤 {lang === "en" ? "Admin" : "Umuhuzabikorwa"}: Tumukunde Joyce
          </Text>
          <Text style={{ fontSize: 14, fontWeight: "bold", color: COLORS.textPrimary, marginTop: 4 }}>
            📞 {lang === "en" ? "Phone" : "Telefone"}: 0785604522
          </Text>
          <Text style={{ fontSize: 14, fontWeight: "bold", color: COLORS.textPrimary, marginTop: 4 }}>
            ✉️ Email: tumukundejoyce101@gmail.com
          </Text>
          <Text style={{ fontSize: 12, color: COLORS.textSecondary, marginTop: 4, fontStyle: "italic" }}>
            {lang === "en" ? "Support Hours: Monday - Friday, 8 AM - 5 PM" : "Igihe cy'ubufasha: Kuva ku wa mbere kugeza ku wa gatanu, 8 AM - 5 PM"}
          </Text>
        </View>
      </View>

      <View style={styles.historyCard}>
        <Text style={styles.label}>{t("settings.about")}</Text>
        <Text style={styles.noteBody}>Version 1.0.0. Designed for local farmers in Rwanda.</Text>
      </View>

      <TouchableOpacity style={styles.secondaryButton} onPress={logout}>
        <Text style={styles.secondaryButtonText}>{t("settings.logout")}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};


// ================= 11. OFFICER ALERTS SCREEN =================
export const OfficerAlertsScreen = () => {
  const isOffline = useAuthStore((state) => state.isOffline);
  const isManualOffline = useAuthStore((state) => state.isManualOffline);
  const setManualOffline = useAuthStore((state) => state.setManualOffline);
  const setOffline = useAuthStore((state) => state.setOffline);
  const user = useAuthStore((state) => state.user);
  const lang = user?.language || "en";

  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Reschedule state map: key is meeting_id, value is YYYY-MM-DD HH:MM string
  const [rescheduleTimes, setRescheduleTimes] = useState<{[key: number]: string}>({});
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  useEffect(() => {
    fetchMeetings();
  }, [isOffline]);

  const fetchMeetings = async () => {
    setLoading(true);
    try {
      if (!isOffline) {
        const res = await api.get("/api/v1/officer/meetings");
        setMeetings(res.data);
      } else {
        // Fallback mock meetings for offline simulation
        setMeetings([
          { id: 101, farmer_id: 1, purpose: "Irish Potato leaf spot inspection", status: "pending", meeting_at: "2026-06-12T10:00:00Z", farmer_name: "Jean Bosco Nshimiyimana" },
          { id: 102, farmer_id: 2, purpose: "Sorghum fertilizer top dress assessment", status: "approved", meeting_at: "2026-06-14T09:00:00Z", farmer_name: "Marie Claire Umutoni" },
          { id: 103, farmer_id: 3, purpose: "Wheat rust inspection and treatment plan", status: "approved", meeting_at: "2026-06-22T10:00:00Z", farmer_name: "Jean Bosco Nshimiyimana" },
          { id: 104, farmer_id: 1, purpose: "Maize yield estimation & storage check", status: "approved", meeting_at: "2026-06-25T14:30:00Z", farmer_name: "Emmanuel Hakizimana" }
        ]);
      }
    } catch (e) {
      console.error(e);
      // Fallback mock
      setMeetings([
        { id: 101, farmer_id: 1, purpose: "Irish Potato leaf spot inspection", status: "pending", meeting_at: "2026-06-12T10:00:00Z", farmer_name: "Jean Bosco Nshimiyimana" },
        { id: 102, farmer_id: 2, purpose: "Sorghum fertilizer top dress assessment", status: "approved", meeting_at: "2026-06-14T09:00:00Z", farmer_name: "Marie Claire Umutoni" },
        { id: 103, farmer_id: 3, purpose: "Wheat rust inspection and treatment plan", status: "approved", meeting_at: "2026-06-22T10:00:00Z", farmer_name: "Jean Bosco Nshimiyimana" },
        { id: 104, farmer_id: 1, purpose: "Maize yield estimation & storage check", status: "approved", meeting_at: "2026-06-25T14:30:00Z", farmer_name: "Emmanuel Hakizimana" }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveMeeting = async (meetingId: number, preferredAt: string) => {
    const timeToSubmit = rescheduleTimes[meetingId] || preferredAt;
    
    // Validate datetime format YYYY-MM-DD HH:MM
    const regex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
    const formattedInput = timeToSubmit.replace("T", " ").substring(0, 16);
    if (!regex.test(formattedInput)) {
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Error",
        lang === "rw"
          ? "Itariki n'isaha bigomba kuba mu buryo bwa: YYYY-MM-DD HH:MM"
          : "Date & Time must be in format YYYY-MM-DD HH:MM (e.g. 2026-06-12 10:00)"
      );
      return;
    }

    const formattedDate = formattedInput.replace(" ", "T") + ":00Z";

    if (isOffline) {
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Offline",
        lang === "rw" 
          ? "Ntiwashobora kwemeza gahunda uri offline. Nyamuneka yinjire kuri murandasi."
          : "You cannot approve or reschedule appointments while offline. Please connect to the internet."
      );
      return;
    }

    setUpdatingId(meetingId);
    try {
      await api.put(`/api/v1/officer/meetings/${meetingId}/approve`, {
        meeting_at: formattedDate,
        status: "approved"
      });
      Alert.alert(
        lang === "rw" ? "Byagenze Neza" : "Success",
        lang === "rw" ? "Gahunda y'umubonano yemejwe neza!" : "Appointment approved successfully!"
      );
      fetchMeetings();
    } catch (e: any) {
      console.error(e);
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Error",
        e.response?.data?.detail || (lang === "rw" ? "Ntiyashoboye kwemezwa" : "Failed to approve appointment")
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleManualOffline = (value: boolean) => {
    setManualOffline(value);
    setOffline(value);
  };

  const approvedMeetings = meetings.filter(m => m.status === "approved");
  const pendingMeetings = meetings.filter(m => m.status === "pending");

  // Split approved meetings into upcoming and completed based on current date
  const now = new Date();
  const upcomingMeetings = approvedMeetings.filter(m => new Date(m.meeting_at) >= now);
  const completedMeetings = approvedMeetings.filter(m => new Date(m.meeting_at) < now);

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{lang === "rw" ? "Gahunda & Impiri" : "Officer Alerts"}</Text>
      
      {/* Network Status Banner */}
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

      {/* Reminders of Upcoming Meetings */}
      <Text style={styles.sectionTitle}>
        📅 {lang === "rw" ? "Gahunda Zegereje (Imbonano)" : "Upcoming Event Reminders (Scheduled)"}
      </Text>
      {upcomingMeetings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {lang === "rw" ? "Nta gahunda yegereje ufite." : "No upcoming events scheduled."}
          </Text>
        </View>
      ) : (
        upcomingMeetings.map((item) => {
          const dateStr = new Date(item.meeting_at).toLocaleString([], { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit',
            timeZoneName: 'short'
          });
          return (
            <View key={item.id} style={[styles.appointmentCard, { borderLeftColor: COLORS.primary }]}>
              <Text style={styles.appointmentPurpose}>{item.purpose}</Text>
              <Text style={styles.appointmentDetail}>
                👤 {lang === "rw" ? "Umuhinzi" : "Farmer"}: {item.farmer_name || `Farmer #${item.farmer_id}`}
              </Text>
              <Text style={styles.appointmentDetail}>
                ⏰ {dateStr}
              </Text>
            </View>
          );
        })
      )}

      {/* Completed Meetings (Done) */}
      <Text style={[styles.sectionTitle, { marginTop: SPACING.md }]}>
        ✅ {lang === "rw" ? "Gahunda Zashize (Zarangiye)" : "Completed Meetings (Done)"}
      </Text>
      {completedMeetings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {lang === "rw" ? "Nta gahunda yarangiye ihari." : "No completed meetings."}
          </Text>
        </View>
      ) : (
        completedMeetings.map((item) => {
          const dateStr = new Date(item.meeting_at).toLocaleString([], { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit',
            timeZoneName: 'short'
          });
          return (
            <View key={item.id} style={[styles.appointmentCard, { borderLeftColor: COLORS.success, backgroundColor: "rgba(46, 204, 113, 0.05)" }]}>
              <Text style={[styles.appointmentPurpose, { textDecorationLine: "line-through", color: COLORS.textSecondary }]}>{item.purpose}</Text>
              <Text style={styles.appointmentDetail}>
                👤 {lang === "rw" ? "Umuhinzi" : "Farmer"}: {item.farmer_name || `Farmer #${item.farmer_id}`}
              </Text>
              <Text style={styles.appointmentDetail}>
                📅 {dateStr}
              </Text>
              <View style={{ position: "absolute", right: 12, top: 12, backgroundColor: COLORS.success, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ color: COLORS.white, fontSize: 10, fontWeight: "bold" }}>
                  {lang === "rw" ? "BYARANGIYE" : "DONE"}
                </Text>
              </View>
            </View>
          );
        })
      )}

      {/* Pending Requests & Schedule Forms */}
      <Text style={[styles.sectionTitle, { marginTop: SPACING.md }]}>
        📥 {lang === "rw" ? "Gahunda Zitegereje Kwemezwa" : "Pending Meeting Requests"}
      </Text>
      {pendingMeetings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {lang === "rw" ? "Nta gahunda nshya zitegereje kwemezwa." : "No pending meeting requests."}
          </Text>
        </View>
      ) : (
        pendingMeetings.map((item) => {
          const timeVal = rescheduleTimes[item.id] !== undefined 
            ? rescheduleTimes[item.id] 
            : item.meeting_at.replace("T", " ").substring(0, 16);
            
          return (
            <View key={item.id} style={styles.formCard}>
              <Text style={styles.appointmentPurpose}>{item.purpose}</Text>
              <Text style={[styles.appointmentDetail, { marginBottom: 8 }]}>
                👤 {lang === "rw" ? "Umuhinzi" : "Farmer"}: {item.farmer_name || `Farmer #${item.farmer_id}`}
              </Text>
              
              <Text style={styles.formLabel}>
                {lang === "rw" ? "Itariki n'isaha by'umubonano (YYYY-MM-DD HH:MM)" : "Schedule Day & Time (YYYY-MM-DD HH:MM)"}
              </Text>
              <TextInput
                style={styles.formInput}
                value={timeVal}
                onChangeText={(text) => setRescheduleTimes(prev => ({...prev, [item.id]: text}))}
                placeholder="YYYY-MM-DD HH:MM"
              />

              <TouchableOpacity
                style={styles.formSubmitButton}
                onPress={() => handleApproveMeeting(item.id, item.meeting_at)}
                disabled={updatingId === item.id}
              >
                {updatingId === item.id ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.formSubmitButtonText}>
                    {lang === "rw" ? "Emeza & Gena Igihe" : "Approve & Schedule"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          );
        })
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
};


// ================= 12. AGRO-DEALER ALERTS SCREEN =================
export const DealerAlertsScreen = () => {
  const isOffline = useAuthStore((state) => state.isOffline);
  const isManualOffline = useAuthStore((state) => state.isManualOffline);
  const setManualOffline = useAuthStore((state) => state.setManualOffline);
  const setOffline = useAuthStore((state) => state.setOffline);
  const user = useAuthStore((state) => state.user);
  const lang = user?.language || "en";

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);

  useEffect(() => {
    fetchOrders();
  }, [isOffline]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      if (!isOffline) {
        const res = await api.get("/api/v1/dealer/orders");
        setOrders(res.data);
      } else {
        // Offline mocks
        setOrders([
          { id: 201, farmer_id: 1, farmer_name: "Jean Bosco Nshimiyimana", status: "pending", items: { fertilizer_type: "NPK", fertilizer_qty_kg: 50, seed_variety: "Kinigi", seed_qty_kg: 20 }, total_cost_rwf: 91000, created_at: "2026-06-11T08:00:00Z" },
          { id: 202, farmer_id: 2, farmer_name: "Marie Claire Umutoni", status: "fulfilled", items: { fertilizer_type: "DAP", fertilizer_qty_kg: 100, seed_variety: "RWR1180", seed_qty_kg: 25 }, total_cost_rwf: 160000, created_at: "2026-06-10T12:00:00Z" }
        ]);
      }
    } catch (e) {
      console.error(e);
      setOrders([
        { id: 201, farmer_id: 1, farmer_name: "Jean Bosco Nshimiyimana", status: "pending", items: { fertilizer_type: "NPK", fertilizer_qty_kg: 50, seed_variety: "Kinigi", seed_qty_kg: 20 }, total_cost_rwf: 91000, created_at: "2026-06-11T08:00:00Z" },
        { id: 202, farmer_id: 2, farmer_name: "Marie Claire Umutoni", status: "fulfilled", items: { fertilizer_type: "DAP", fertilizer_qty_kg: 100, seed_variety: "RWR1180", seed_qty_kg: 25 }, total_cost_rwf: 160000, created_at: "2026-06-10T12:00:00Z" }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveOrder = async (orderId: number) => {
    if (isOffline) {
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Offline",
        lang === "rw" 
          ? "Ntiwashobora kwemeza inyongeramusaruro uri offline. Nyamuneka yinjire kuri murandasi."
          : "You cannot confirm orders while offline. Please connect to the internet."
      );
      return;
    }

    setApprovingId(orderId);
    try {
      await api.put(`/api/v1/dealer/orders/${orderId}/status`, { status: "confirmed" });
      Alert.alert(
        lang === "rw" ? "Byagenze Neza" : "Order Confirmed",
        lang === "rw" ? "Inyungu z'uwo muhinzi zemejwe neza!" : "Farmer order confirmed successfully!"
      );
      fetchOrders();
    } catch (e) {
      console.error(e);
      Alert.alert(
        lang === "rw" ? "Ikibazo" : "Error",
        lang === "rw" ? "Ntiyashoboye kwemezwa" : "Failed to confirm order"
      );
    } finally {
      setApprovingId(null);
    }
  };

  const handleToggleManualOffline = (value: boolean) => {
    setManualOffline(value);
    setOffline(value);
  };

  const pendingOrders = orders.filter(o => o.status === "pending");
  const confirmedFulfilledOrders = orders.filter(o => o.status === "fulfilled");

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{lang === "rw" ? "Ibikorerwa & Alerts" : "Agro-Dealer Alerts"}</Text>
      
      {/* Network Status Banner */}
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

      {/* Orders Waiting for Approval */}
      <Text style={styles.sectionTitle}>
        📦 {lang === "rw" ? "Inyongeramusaruro Zitegereje Kwemezwa" : "Orders Awaiting Approval"}
      </Text>
      {pendingOrders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {lang === "rw" ? "Nta gahunda y'inyongeramusaruro irindiriye kwemezwa." : "No orders awaiting approval."}
          </Text>
        </View>
      ) : (
        pendingOrders.map((item) => (
          <View key={item.id} style={styles.formCard}>
            <View style={styles.recItemHeader}>
              <Text style={styles.historyCardTitle}>Order #{item.id}</Text>
              <Text style={[styles.statusBadgeText, { color: COLORS.warning, fontWeight: "bold" }]}>
                {lang === "rw" ? "BITEGEREJWE" : "PENDING"}
              </Text>
            </View>
            <Text style={styles.appointmentDetail}>
              👤 {lang === "rw" ? "Umuhinzi" : "Farmer"}: {item.farmer_name || `Farmer #${item.farmer_id}`}
            </Text>
            
            <View style={{ marginVertical: 8, padding: 8, backgroundColor: COLORS.background, borderRadius: 6 }}>
              {item.items.fertilizer_type && item.items.fertilizer_type !== "None" && (
                <Text style={{ fontSize: 13, color: COLORS.textPrimary }}>
                  • {item.items.fertilizer_type}: {item.items.fertilizer_qty_kg} kg
                </Text>
              )}
              {item.items.seed_variety && item.items.seed_variety !== "None" && (
                <Text style={{ fontSize: 13, color: COLORS.textPrimary, marginTop: 2 }}>
                  • {item.items.seed_variety}: {item.items.seed_qty_kg} kg
                </Text>
              )}
              {item.items.pesticide_type && item.items.pesticide_type !== "None" && (
                <Text style={{ fontSize: 13, color: COLORS.textPrimary, marginTop: 2 }}>
                  • {item.items.pesticide_type}: {item.items.pesticide_qty} L
                </Text>
              )}
              <Text style={{ fontSize: 13, fontWeight: "bold", color: COLORS.primary, marginTop: 4 }}>
                {lang === "rw" ? "Igiciro cyose" : "Total Cost"}: {item.total_cost_rwf ? item.total_cost_rwf.toLocaleString() : 0} RWF
              </Text>
            </View>

            <TouchableOpacity
              style={styles.formSubmitButton}
              onPress={() => handleApproveOrder(item.id)}
              disabled={approvingId === item.id}
            >
              {approvingId === item.id ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.formSubmitButtonText}>
                  {lang === "rw" ? "Emeza kandi Utange inyungu" : "Confirm Order"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        ))
      )}

      {/* Confirmation Notifications (Fulfilled / Received) */}
      <Text style={[styles.sectionTitle, { marginTop: SPACING.md }]}>
        🔔 {lang === "rw" ? "Ibimenyetso by'Ibyemejwe (Farmer Confirmations)" : "Farmer Confirmation Notifications"}
      </Text>
      {confirmedFulfilledOrders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {lang === "rw" ? "Nta bimenyetso by'imihigo biraboneka." : "No farmer receipt confirmations yet."}
          </Text>
        </View>
      ) : (
        confirmedFulfilledOrders.map((item) => (
          <View key={item.id} style={[styles.appointmentCard, { borderLeftColor: COLORS.success }]}>
            <Text style={{ fontWeight: "bold", color: COLORS.success, fontSize: 14 }}>
              ✓ {lang === "rw" ? "Ibyemejwe n'Umuhinzi" : "Receipt Confirmed"}
            </Text>
            <Text style={[styles.noteBody, { marginTop: 4 }]}>
              {lang === "rw"
                ? `Umuhinzi ${item.farmer_name} yemeje ko yakiriye inyongeramusaruro kuri gahunda y'itegeko #${item.id}.`
                : `Farmer ${item.farmer_name} confirmed they successfully received their inputs for order #${item.id}.`}
            </Text>
            <Text style={styles.appointmentDetail}>
              📦 {item.items.fertilizer_type || "Inputs"} / {item.items.seed_variety || "Seeds"}
            </Text>
          </View>
        ))
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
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
  logoutBadge: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BORDER_RADIUS.button,
  },
  logoutBadgeText: {
    color: COLORS.error,
    fontWeight: "bold",
    fontSize: 12,
  },
  logoutBadgeTextOffline: {
    color: COLORS.textSecondary,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginVertical: SPACING.sm,
  },
  farmerCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.sm,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    ...SHADOWS.light,
  },
  farmerCardName: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  farmerCardDetail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  statusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  statusBadgeText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 11,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
    textAlign: "center",
  },
  profileCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.md,
    ...SHADOWS.light,
  },
  profileTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  profileRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: SPACING.xs,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.border,
  },
  profileLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  profileVal: {
    fontSize: 14,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: SPACING.md,
  },
  primaryButtonHalf: {
    flex: 1,
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginHorizontal: 4,
  },
  secondaryButtonHalf: {
    flex: 1,
    height: 48,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginHorizontal: 4,
  },
  redButtonHalf: {
    flex: 1,
    height: 48,
    backgroundColor: COLORS.error,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginHorizontal: 4,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "bold",
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "bold",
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
  tapReviewText: {
    color: COLORS.secondary,
    fontWeight: "bold",
    fontSize: 12,
    marginTop: 6,
    alignSelf: "flex-end",
  },
  reviewSpecCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.secondary,
    marginBottom: SPACING.md,
  },
  specTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  specLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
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
  inputArea: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.background,
  },
  chatInput: {
    flex: 1,
    height: 44,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
    marginRight: SPACING.sm,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.light,
  },
  sendButtonText: {
    color: COLORS.white,
    fontSize: 20,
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
    marginTop: 4,
  },
  noteDate: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  noteBody: {
    fontSize: 13,
    color: COLORS.textPrimary,
    marginTop: 4,
    lineHeight: 18,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    minHeight: 100,
    ...SHADOWS.light,
  },
  statNum: {
    fontSize: 28,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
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
  primaryButton: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    ...SHADOWS.light,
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
  resultFooter: {
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderColor: COLORS.border,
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
    marginTop: SPACING.xs,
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
  appointmentDetail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.lg,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  formCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.md,
    ...SHADOWS.light,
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
  appointmentPurpose: {
    fontSize: 14,
    fontWeight: "bold",
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  alertCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.card,
    marginBottom: SPACING.sm,
    borderLeftWidth: 4,
    borderLeftColor: "#f1c40f",
  },
  alertHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  alertCategory: {
    fontSize: 14,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  alertStatus: {
    fontSize: 11,
    fontWeight: "bold",
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  statusOpen: {
    backgroundColor: "rgba(243, 156, 18, 0.1)",
    color: "#d35400",
  },
  statusResolved: {
    backgroundColor: "rgba(46, 204, 113, 0.1)",
    color: "#27ae60",
  },
  alertDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  resolveForm: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  resolveInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    padding: 8,
    fontSize: 13,
    minHeight: 60,
    backgroundColor: "#fafafa",
    marginBottom: 8,
    textAlignVertical: "top",
  },
  resolveBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.button,
    alignItems: "center",
    justifyContent: "center",
  },
  resolveBtnText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 13,
  },
  resolvedInfo: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  resolvedTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#27ae60",
    marginBottom: 2,
  },
  resolverName: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  resolutionNote: {
    fontSize: 13,
    color: COLORS.textPrimary,
    fontStyle: "italic",
    backgroundColor: "#f4fdf6",
    padding: 8,
    borderRadius: 4,
  },
});
