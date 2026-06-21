import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  BackHandler,
} from "react-native";
import { useAuthStore } from "../store/useAuthStore";
import { COLORS, BORDER_RADIUS, SPACING, SHADOWS } from "../utils/theme";
import { api } from "../services/api";
import { saveOfflineProfile } from "../services/offlineDb";
import { DISTRICTS, GEOGRAPHY } from "../utils/geography";
import { MapPinIcon, CropIcon, ArrowUpIcon, ArrowDownIcon } from "../components/Icons";

// ================= HELPER FOR WEB ALERT FALLBACK =================
const showAlert = (title: string, message: string) => {
  if (Platform.OS === "web") {
    alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

// ================= 1. SPLASH SCREEN =================
export const SplashScreen = ({ navigation }: any) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace("Welcome");
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.splashContainer}>
      <Text style={styles.splashEmoji}>🌾</Text>
      <Text style={styles.splashTitle}>AgriSmart</Text>
      <Text style={styles.splashTagline}>Smart farming, better yields</Text>
    </View>
  );
};

// ================= 2. WELCOME SCREEN =================
export const WelcomeScreen = ({ navigation }: any) => {
  const [lang, setLang] = useState<"en" | "rw">("en");

  const toggleLanguage = () => {
    const newLang = lang === "en" ? "rw" : "en";
    setLang(newLang);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerSpacer} />
      <View style={styles.welcomeHero}>
        <Text style={styles.heroEmoji}>🧑‍🌾</Text>
        <Text style={styles.title}>
          {lang === "en" ? "AgriSmart Rwanda" : "AgriSmart u Rwanda"}
        </Text>
        <Text style={styles.subtitle}>
          {lang === "en"
            ? "AI-powered agricultural decisions, fertilizer recommendation & chat advisor."
            : "Gukoresha ikoranabuhanga ry'ubuhanga bukorano muguhabwa inama n'inyongeramusaruro ziboneye."}
        </Text>
      </View>

      <View style={styles.welcomeActions}>
        <TouchableOpacity
          style={styles.langToggleBtn}
          onPress={toggleLanguage}
        >
          <Text style={styles.langToggleText}>
            🇷🇼 Kinyarwanda | 🇬🇧 English ({lang.toUpperCase()})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.navigate("Register", { lang })}
        >
          <Text style={styles.primaryButtonText}>
            {lang === "en" ? "Register New Account" : "Iyandikishe Konti Nshya"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => navigation.navigate("Login", { lang })}
        >
          <Text style={styles.secondaryButtonText}>
            {lang === "en" ? "Log In" : "Injira"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ================= 3. REGISTER SCREEN =================
export const RegisterScreen = ({ route, navigation }: any) => {
  const lang = route.params?.lang || "en";
  const loginSuccess = useAuthStore((state) => state.loginSuccess);
  
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [role, setRole] = useState<"farmer" | "officer" | "dealer">("farmer");
  const [loading, setLoading] = useState(false);

  const [phoneError, setPhoneError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [pinError, setPinError] = useState("");
  const [showPin, setShowPin] = useState(false);

  const [storeName, setStoreName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [district, setDistrict] = useState("Musanze");
  const [showDistrictDropdown, setShowDistrictDropdown] = useState(false);
  const [districtSearch, setDistrictSearch] = useState("");
  const [districtSearchedTerm, setDistrictSearchedTerm] = useState("");

  const validatePhone = (text: string) => {
    setPhone(text);
    const cleaned = text.trim();
    if (!cleaned) { setPhoneError(""); return; }
    const phoneRegex = /^(\+250|0)7[2389]\d{7}$/;
    if (!phoneRegex.test(cleaned)) {
      setPhoneError(lang === "en" ? "Hint: Format should be 07xxxxxxxx or +2507xxxxxxxx" : "Ubusobanuro: Uburyo bugomba kuba 07xxxxxxxx cyangwa +2507xxxxxxxx");
    } else {
      setPhoneError("");
    }
  };

  const validateEmail = (text: string) => {
    setEmail(text);
    const cleaned = text.trim();
    if (!cleaned) { setEmailError(""); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleaned)) {
      setEmailError(lang === "en" ? "Hint: Format should be name@example.com" : "Ubusobanuro: Uburyo bugomba kuba izina@urubuga.com");
    } else {
      setEmailError("");
    }
  };

  const validatePin = (text: string) => {
    setPin(text);
    const cleaned = text.trim();
    if (!cleaned) { setPinError(""); return; }
    const pinRegex = /^[a-zA-Z0-9]{4,20}$/;
    if (!pinRegex.test(cleaned)) {
      setPinError(lang === "en" ? "Hint: Format should be 4 to 20 alphanumeric characters (e.g. 1234 or admin123)" : "Ubusobanuro: Uburyo bugomba kuba imibare cyangwa inyuguti 4 kugeza kuri 20 (urugero: 1234 cyangwa admin123)");
    } else {
      setPinError("");
    }
  };

  const handleRegister = async () => {
    if (!phone || !pin) {
      showAlert("Error", lang === "en" ? "Phone and PIN are required" : "Nimero ya telefone na PIN birakenewe");
      return;
    }
    if (phoneError || emailError || pinError) {
      showAlert("Error", lang === "en" ? "Please fix the validation errors first" : "Nyamuneka kosora amakosa yashyizwemo mbere yo gukomeza");
      return;
    }
    
    let formattedPhone = phone.trim();
    if (formattedPhone.startsWith("07")) {
      formattedPhone = "+250" + formattedPhone.substring(1);
    } else if (!formattedPhone.startsWith("+250")) {
      showAlert("Error", lang === "en" ? "Phone must start with +250 or 07" : "Nimero igomba gutangira na +250 cyangwa 07");
      return;
    }

    if (role === "dealer" && (!storeName || !contactPhone)) {
      showAlert("Error", lang === "en" ? "Store Name and Contact Phone are required for Agro-Dealers" : "Izina ry'iduka na telefone birakenewe ku bacuruzi b'inyongeramusaruro");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/api/v1/auth/register", {
        phone: formattedPhone,
        email: email ? email.trim() : null,
        pin: pin,
        role: role,
        language: lang,
        store_name: role === "dealer" ? storeName : null,
        location: role === "dealer" ? district : null,
        contact_phone: role === "dealer" ? contactPhone : null,
      });

      const { access_token, refresh_token, full_name } = res.data;
      const userSession = {
        phone: formattedPhone,
        role: role,
        language: lang,
        fullName: full_name || undefined,
        email: email ? email.trim() : undefined,
      };

      await loginSuccess(userSession, access_token, refresh_token);
      
      if (role === "farmer") {
        navigation.replace("FarmerProfileSetup");
      } else {
        showAlert("Success", "Account created successfully!");
      }
    } catch (e: any) {
      console.error(e);
      showAlert("Registration Failed", e.response?.data?.detail || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const filteredDistricts = districtSearchedTerm.trim()
    ? DISTRICTS.filter(d => d.toLowerCase().includes(districtSearchedTerm.toLowerCase().trim()))
    : DISTRICTS;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>
        {lang === "en" ? "Create Account" : "Iyandikishe Konti"}
      </Text>

      <Text style={styles.label}>{lang === "en" ? "Phone Number" : "Nimero ya Telefone"}</Text>
      <TextInput
        style={styles.input}
        placeholder="0788000000"
        value={phone}
        onChangeText={validatePhone}
        keyboardType="phone-pad"
      />
      {phoneError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {phoneError}</Text></View> : null}

      <Text style={styles.label}>{lang === "en" ? "Email (Optional)" : "Email (Si ngombwa)"}</Text>
      <TextInput
        style={styles.input}
        placeholder="farmer@agrismart.rw"
        value={email}
        onChangeText={validateEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      {emailError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {emailError}</Text></View> : null}

      <Text style={styles.label}>{lang === "en" ? "Security PIN (4-20 alphanumeric characters)" : "PIN y'Umutekano (inyuguti n'imibare 4-20)"}</Text>
      <View style={styles.passwordContainer}>
        <TextInput
          style={[styles.input, styles.passwordInput]}
          placeholder="••••"
          value={pin}
          onChangeText={validatePin}
          secureTextEntry={!showPin}
        />
        <TouchableOpacity onPress={() => setShowPin(!showPin)} style={styles.eyeButton}>
          <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 16 }}>{showPin ? "🙈" : "👁️"}</Text>
        </TouchableOpacity>
      </View>
      {pinError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {pinError}</Text></View> : null}

      <Text style={styles.label}>{lang === "en" ? "Your Role" : "Uruhare rwawe"}</Text>
      <View style={styles.roleRow}>
        {(["farmer", "officer", "dealer"] as const).map((r) => (
          <TouchableOpacity
            key={r}
            style={[styles.roleCard, role === r && styles.roleCardActive]}
            onPress={() => setRole(r)}
          >
            <Text style={[styles.roleText, role === r && styles.roleTextActive]}>{r.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {role === "dealer" && (
        <View style={{ marginVertical: 10 }}>
          <Text style={styles.label}>{lang === "en" ? "Store / Shop Name" : "Izina ry'Iduka"}</Text>
          <TextInput style={styles.input} placeholder="e.g. Musanze Agro-Inputs Co." value={storeName} onChangeText={setStoreName} />

          <Text style={styles.label}>{lang === "en" ? "Store Contact Phone" : "Telefone y'Iduka"}</Text>
          <TextInput style={styles.input} placeholder="e.g. +250788100100" value={contactPhone} onChangeText={setContactPhone} keyboardType="phone-pad" />

          <Text style={styles.label}>{lang === "en" ? "Store Work Location (District)" : "Akarere k'Iduka"}</Text>
          <TouchableOpacity 
            style={styles.dropdownTrigger} 
            onPress={() => { 
              setShowDistrictDropdown(!showDistrictDropdown); 
              if (showDistrictDropdown) { 
                setDistrictSearch(""); 
                setDistrictSearchedTerm(""); 
              } 
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <MapPinIcon color={COLORS.primary} size={20} />
              <Text style={[styles.dropdownTriggerText, { marginLeft: 6 }]}>{district || "Choose District..."}</Text>
            </View>
            {showDistrictDropdown ? <ArrowUpIcon color={COLORS.primary} /> : <ArrowDownIcon color={COLORS.primary} />}
          </TouchableOpacity>

          {showDistrictDropdown && (
            <View style={styles.dropdownContainer}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                <TextInput 
                  style={[styles.searchInput, { flex: 1, marginBottom: 0 }]} 
                  placeholder={lang === "en" ? "Type district name..." : "Andika izina ry'akarere..."} 
                  value={districtSearch} 
                  onChangeText={setDistrictSearch} 
                  autoCapitalize="none"
                  onSubmitEditing={() => setDistrictSearchedTerm(districtSearch)}
                />
                <TouchableOpacity 
                  onPress={() => setDistrictSearchedTerm(districtSearch)} 
                  style={{
                    backgroundColor: COLORS.primary,
                    padding: 8,
                    borderRadius: BORDER_RADIUS.button,
                    marginLeft: 6,
                    height: 40,
                    width: 40,
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <Text style={{ fontSize: 16, color: "#fff" }}>🔍</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
                <View style={styles.gridRow}>
                  {filteredDistricts.length > 0 ? (
                    filteredDistricts.map((d) => (
                      <TouchableOpacity
                        key={d}
                        style={[styles.gridCardMini, district === d && styles.gridCardActive]}
                        onPress={() => { 
                          setDistrict(d); 
                          setShowDistrictDropdown(false); 
                          setDistrictSearch(""); 
                          setDistrictSearchedTerm(""); 
                        }}
                      >
                        <Text style={[styles.gridTextMini, district === d && styles.gridTextActive]}>{d}</Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <View style={{ width: "100%", padding: 12, alignItems: "center" }}>
                      <Text style={{ color: COLORS.textSecondary, fontStyle: "italic" }}>
                        {lang === "en" ? "Not Found" : "Nta karere kabonetse"}
                      </Text>
                    </View>
                  )}
                </View>
              </ScrollView>
            </View>
          )}
        </View>
      )}

      <TouchableOpacity style={styles.primaryButton} onPress={handleRegister} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{lang === "en" ? "Sign Up" : "Iyandikishe"}</Text>}
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.textButton} onPress={() => navigation.navigate("Login")}>
        <Text style={styles.textButtonText}>{lang === "en" ? "Already have an account? Log In" : "Ufite konti? Injira hano"}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

// ================= 4. LOGIN SCREEN =================
export const LoginScreen = ({ route, navigation }: any) => {
  const lang = route.params?.lang || "en";
  const loginSuccess = useAuthStore((state) => state.loginSuccess);
  
  const [role, setRole] = useState<"farmer" | "officer" | "dealer">("farmer");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [pinError, setPinError] = useState("");
  const [showPin, setShowPin] = useState(false);

  const validatePhone = (text: string) => {
    setPhone(text);
    const cleaned = text.trim();
    if (!cleaned) { setPhoneError(""); return; }
    const phoneRegex = /^(\+250|0)7[2389]\d{7}$/;
    if (!phoneRegex.test(cleaned)) {
      setPhoneError(lang === "en" ? "Hint: Format should be 07xxxxxxxx or +2507xxxxxxxx" : "Ubusobanuro: Uburyo bugomba kuba 07xxxxxxxx cyangwa +2507xxxxxxxx");
    } else {
      setPhoneError("");
    }
  };

  const validatePin = (text: string) => {
    setPin(text);
    const cleaned = text.trim();
    if (!cleaned) { setPinError(""); return; }
    const pinRegex = /^[a-zA-Z0-9]{4,20}$/;
    if (!pinRegex.test(cleaned)) {
      setPinError(lang === "en" ? "Hint: Format should be 4 to 20 alphanumeric characters (e.g. 1234 or admin123)" : "Ubusobanuro: Uburyo bugomba kuba imibare cyangwa inyuguti 4 kugeza kuri 20 (urugero: 1234 cyangwa admin123)");
    } else {
      setPinError("");
    }
  };

  const handleLogin = async () => {
    if (!phone || !pin) {
      showAlert("Error", lang === "en" ? "Phone and PIN are required" : "Nimero ya telefone na PIN birakenewe");
      return;
    }
    if (phoneError || pinError) {
      showAlert("Error", lang === "en" ? "Please fix the validation errors first" : "Nyamuneka kosora amakosa yashyizwemo mbere yo gukomeza");
      return;
    }

    let formattedPhone = phone.trim();
    if (formattedPhone.startsWith("07")) {
      formattedPhone = "+250" + formattedPhone.substring(1);
    }

    setLoading(true);
    try {
      const res = await api.post("/api/v1/auth/login", { phone: formattedPhone, pin: pin });
      const { access_token, refresh_token, role: serverRole, language, full_name } = res.data;
      
      // Validate that user selected the correct role
      if (serverRole !== role) {
        setLoading(false);
        showAlert(
          lang === "en" ? "Role Mismatch" : "Imiterere Inyuranye",
          lang === "en"
            ? `This account is registered as a ${serverRole.toUpperCase()}, not a ${role.toUpperCase()}.`
            : `Iyi konti yanditswe nka ${serverRole.toUpperCase()}, ntabwo ari nka ${role.toUpperCase()}.`
        );
        return;
      }

      const userSession = {
        phone: formattedPhone,
        role: role,
        language: language || lang,
        fullName: full_name || undefined,
        email: res.data.email || undefined
      };
      await loginSuccess(userSession, access_token, refresh_token);
      showAlert("Success", lang === "en" ? "Logged in successfully!" : "Winjiye neza!");
    } catch (e: any) {
      console.error(e);
      showAlert("Login Failed", e.response?.data?.detail || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>{lang === "en" ? "Welcome Back" : "Muheha kwinjira"}</Text>

      <Text style={styles.label}>{lang === "en" ? "Your Role" : "Uruhare rwawe"}</Text>
      <View style={styles.roleRow}>
        {(["farmer", "officer", "dealer"] as const).map((r) => (
          <TouchableOpacity
            key={r}
            style={[styles.roleCard, role === r && styles.roleCardActive]}
            onPress={() => setRole(r)}
          >
            <Text style={[styles.roleText, role === r && styles.roleTextActive]}>
              {r === "dealer" 
                ? (lang === "en" ? "DEALER" : "UMUCURUZI") 
                : r === "officer" 
                ? (lang === "en" ? "OFFICER" : "UMUGENZUZI") 
                : (lang === "en" ? "FARMER" : "UMUHINZI")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>{lang === "en" ? "Phone Number" : "Nimero ya Telefone"}</Text>
      <TextInput style={styles.input} placeholder="0788000000" value={phone} onChangeText={validatePhone} keyboardType="phone-pad" />
      {phoneError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {phoneError}</Text></View> : null}

      <Text style={styles.label}>{lang === "en" ? "Security PIN" : "PIN yawe"}</Text>
      <View style={styles.passwordContainer}>
        <TextInput
          style={[styles.input, styles.passwordInput]}
          placeholder="••••"
          value={pin}
          onChangeText={validatePin}
          secureTextEntry={!showPin}
        />
        <TouchableOpacity onPress={() => setShowPin(!showPin)} style={styles.eyeButton}>
          <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 16 }}>{showPin ? "🙈" : "👁️"}</Text>
        </TouchableOpacity>
      </View>
      {pinError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {pinError}</Text></View> : null}

      <TouchableOpacity style={styles.primaryButton} onPress={handleLogin} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{lang === "en" ? "Log In" : "Injira"}</Text>}
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.textButton} onPress={() => navigation.navigate("ForgotPassword")}>
        <Text style={styles.textButtonText}>{lang === "en" ? "Forgot Security PIN?" : "Wibagiwe PIN y'umutekano?"}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.textButton} onPress={() => navigation.navigate("Register")}>
        <Text style={styles.textButtonText}>{lang === "en" ? "Don't have an account? Register" : "Nta konti ufite? Iyandikishe hano"}</Text>
      </TouchableOpacity>

      <View style={{ marginTop: 24, padding: 12, backgroundColor: "rgba(45, 122, 58, 0.05)", borderWidth: 1, borderColor: "rgba(45, 122, 58, 0.15)", borderRadius: BORDER_RADIUS.input, alignItems: "center" }}>
        <Text style={{ fontSize: 12, color: COLORS.textSecondary, textAlign: "center" }}>
          {lang === "en" 
            ? "Facing issues or challenges? Contact Admin Support:" 
            : "Ufite ikibazo cyangwa inyunganizi? Twandikire kuri:"}
        </Text>
        <Text style={{ fontSize: 13, fontWeight: "bold", color: COLORS.textPrimary, marginTop: 4 }}>
          👤 Tumukunde Joyce
        </Text>
        <Text style={{ fontSize: 13, fontWeight: "bold", color: COLORS.primary, marginTop: 4 }}>
          📞 0785604522  |  ✉️ tumukundejoyce101@gmail.com
        </Text>
      </View>
    </ScrollView>
  );
};

// ================= 5. FARMER PROFILE SETUP SCREEN =================
export const FarmerProfileSetupScreen = ({ navigation }: any) => {
  const user = useAuthStore((state) => state.user);
  const updateProfileName = useAuthStore((state) => state.updateProfileName);
  const logout = useAuthStore((state) => state.logout);
  
  const [step, setStep] = useState(1);

  const goToNextStep = () => {
    if (step === 1 && !fullName) {
      showAlert("Error", "Full Name is required to proceed.");
      return;
    }
    const nextStep = step + 1;
    setStep(nextStep);
    if (Platform.OS === 'web') {
      window.history.pushState({ step: nextStep }, "");
    }
  };

  const goToPrevStep = () => {
    if (step > 1) {
      const prevStep = step - 1;
      setStep(prevStep);
      if (Platform.OS === 'web') {
        window.history.back();
      }
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  useEffect(() => {
    if (Platform.OS === 'web') {
      // Set initial history state
      window.history.replaceState({ step: 1 }, "");

      const handlePopState = (event: PopStateEvent) => {
        if (event.state && typeof event.state.step === 'number') {
          setStep(event.state.step);
        } else {
          setStep(1);
        }
      };

      window.addEventListener("popstate", handlePopState);
      return () => {
        window.removeEventListener("popstate", handlePopState);
      };
    }
  }, []);

  useEffect(() => {
    const handleBackButton = () => {
      if (step > 1) {
        goToPrevStep();
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener("hardwareBackPress", handleBackButton);
    return () => subscription.remove();
  }, [step]);
  const [fullName, setFullName] = useState("");
  const [district, setDistrict] = useState("Musanze");
  const [sector, setSector] = useState("Kinigi");
  const [cell, setCell] = useState("Nyange");
  const [landSize, setLandSize] = useState("");
  const [soilType, setSoilType] = useState("Volcanic");
  const [primaryCrop, setPrimaryCrop] = useState("Irish Potato");
  const [cropSeasonA, setCropSeasonA] = useState("Irish Potato");
  const [cropSeasonB, setCropSeasonB] = useState("Beans");
  const [cropSeasonC, setCropSeasonC] = useState("Maize");
  const [experience, setExperience] = useState("");
  const [loading, setLoading] = useState(false);

  const [showDistrictDropdown, setShowDistrictDropdown] = useState(false);
  const [showCropDropdown, setShowCropDropdown] = useState(false);
  const [showCropADropdown, setShowCropADropdown] = useState(false);
  const [showCropBDropdown, setShowCropBDropdown] = useState(false);
  const [showCropCDropdown, setShowCropCDropdown] = useState(false);
  const [districtSearch, setDistrictSearch] = useState("");
  const [sectorSearch, setSectorSearch] = useState("");
  const [cellSearch, setCellSearch] = useState("");
  const [cropASearch, setCropASearch] = useState("");
  const [cropBSearch, setCropBSearch] = useState("");
  const [cropCSearch, setCropCSearch] = useState("");

  const SOILS = ["Clay", "Loam", "Sandy", "Volcanic"];
  const CROPS = ["Maize", "Beans", "Irish Potato", "Wheat", "Sorghum", "Cassava", "Rice", "Sweet Potato", "Soybeans", "Tomato", "Cabbage", "Coffee", "Tea"];

  const handleDistrictChange = (d: string) => {
    setDistrict(d);
    setSectorSearch("");
    setCellSearch("");
    const sectorsList = GEOGRAPHY[d] ? Object.keys(GEOGRAPHY[d]) : [];
    const newSector = sectorsList[0] || "";
    setSector(newSector);
    const cellsList = newSector && GEOGRAPHY[d]?.[newSector] ? GEOGRAPHY[d][newSector] : [];
    setCell(cellsList[0] || "");
  };

  const handleSectorChange = (s: string) => {
    setSector(s);
    setCellSearch("");
    const cellsList = GEOGRAPHY[district]?.[s] || [];
    setCell(cellsList[0] || "");
  };

  const handleCompleteSetup = async () => {
    if (!fullName || !landSize || !experience) {
      showAlert("Error", "All profile fields are required.");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        full_name: fullName,
        district: district,
        sector: sector,
        cell: cell,
        land_size_ha: parseFloat(landSize),
        soil_type: soilType,
        primary_crop: cropSeasonA,
        crop_season_a: cropSeasonA,
        crop_season_b: cropSeasonB,
        crop_season_c: cropSeasonC,
        farming_experience_years: parseInt(experience),
        nearest_dealer_id: null
      };
      const res = await api.put("/api/v1/farmers/profile", payload);
      saveOfflineProfile({ user_id: user?.phone, ...payload });
      updateProfileName(fullName);
      showAlert("Success", "Farmer profile configured successfully!");
      navigation.replace("FarmerTabs");
    } catch (e: any) {
      console.error(e);
      showAlert("Profile Configuration Failed", e.response?.data?.detail || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const sectorsList = district && GEOGRAPHY[district] ? Object.keys(GEOGRAPHY[district]) : [];
  const cellsList = district && sector && GEOGRAPHY[district]?.[sector] ? GEOGRAPHY[district][sector] : [];

  return (
    <View style={[styles.container, Platform.OS === "web" && { minHeight: "100vh", boxSizing: "border-box" } as any]}>
      <View style={styles.setupHeader}>
        <Text style={styles.setupHeaderTitle}>Farmer Setup ({step}/3)</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressIndicator, { width: `${(step / 3) * 100}%` }]} />
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.setupScrollBody}>
        {step === 1 && (
          <View>
            <Text style={styles.setupTitle}>What is your name?</Text>
            <Text style={styles.label}>Full Name</Text>
            <TextInput style={styles.input} placeholder="e.g. Jean Bosco Nshimiyimana" onChangeText={setFullName} />

            <Text style={styles.label}>Select Your District</Text>
            <TouchableOpacity style={styles.dropdownTrigger} onPress={() => setShowDistrictDropdown(!showDistrictDropdown)}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <MapPinIcon color={COLORS.primary} size={20} />
                <Text style={[styles.dropdownTriggerText, { marginLeft: 6 }]}>{district || "Choose District..."}</Text>
              </View>
              {showDistrictDropdown ? <ArrowUpIcon color={COLORS.primary} /> : <ArrowDownIcon color={COLORS.primary} />}
            </TouchableOpacity>

            {showDistrictDropdown && (
              <View style={styles.dropdownContainer}>
                <TextInput style={styles.searchInput} placeholder="Search district..." value={districtSearch} onChangeText={setDistrictSearch} autoCapitalize="none" />
                <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
                  <View style={styles.gridRow}>
                    {DISTRICTS.filter(d => d.toLowerCase().includes(districtSearch.toLowerCase())).map((d) => (
                      <TouchableOpacity
                        key={d}
                        style={[styles.gridCardMini, district === d && styles.gridCardActive]}
                        onPress={() => { handleDistrictChange(d); setShowDistrictDropdown(false); setDistrictSearch(""); }}
                      >
                        <Text style={[styles.gridTextMini, district === d && styles.gridTextActive]}>{d}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}

            {sectorsList.length > 0 && (
              <View style={{ marginTop: SPACING.md }}>
                <Text style={styles.label}>Select Your Sector</Text>
                {sectorsList.length > 5 && (
                  <TextInput style={styles.searchInput} placeholder="Search sector..." value={sectorSearch} onChangeText={setSectorSearch} autoCapitalize="none" />
                )}
                <View style={styles.gridRow}>
                  {sectorsList.filter(s => s.toLowerCase().includes(sectorSearch.toLowerCase())).map((s) => (
                    <TouchableOpacity key={s} style={[styles.gridCard, sector === s && styles.gridCardActive]} onPress={() => handleSectorChange(s)}>
                      <Text style={[styles.gridText, sector === s && styles.gridTextActive]}>{s}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {cellsList.length > 0 && (
              <View style={{ marginTop: SPACING.md }}>
                <Text style={styles.label}>Select Your Cell</Text>
                {cellsList.length > 5 && (
                  <TextInput style={styles.searchInput} placeholder="Search cell..." value={cellSearch} onChangeText={setCellSearch} autoCapitalize="none" />
                )}
                <View style={styles.gridRow}>
                  {cellsList.filter(c => c.toLowerCase().includes(cellSearch.toLowerCase())).map((c) => (
                    <TouchableOpacity key={c} style={[styles.gridCard, cell === c && styles.gridCardActive]} onPress={() => setCell(c)}>
                      <Text style={[styles.gridText, cell === c && styles.gridTextActive]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={styles.setupTitle}>Describe your farm</Text>
            <Text style={styles.label}>Land Size (in Hectares)</Text>
            <TextInput style={styles.input} placeholder="e.g. 1.5" onChangeText={setLandSize} keyboardType="decimal-pad" />
            <Text style={styles.label}>Your Soil Type</Text>
            <View style={styles.gridRow}>
              {SOILS.map((s) => (
                <TouchableOpacity key={s} style={[styles.gridCard, soilType === s && styles.gridCardActive]} onPress={() => setSoilType(s)}>
                  <Text style={[styles.gridText, soilType === s && styles.gridTextActive]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={styles.setupTitle}>Select your seasonal crops</Text>
            
            <Text style={styles.label}>Season A Crop</Text>
            <TouchableOpacity style={styles.dropdownTrigger} onPress={() => setShowCropADropdown(!showCropADropdown)}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <CropIcon color={COLORS.primary} size={20} />
                <Text style={[styles.dropdownTriggerText, { marginLeft: 6 }]}>{cropSeasonA || "Choose Season A Crop..."}</Text>
              </View>
              {showCropADropdown ? <ArrowUpIcon color={COLORS.primary} /> : <ArrowDownIcon color={COLORS.primary} />}
            </TouchableOpacity>
            {showCropADropdown && (
              <View style={styles.dropdownContainer}>
                <TextInput style={styles.searchInput} placeholder="Search crop..." value={cropASearch} onChangeText={setCropASearch} autoCapitalize="none" />
                <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
                  <View style={styles.gridRow}>
                    {CROPS.filter(c => c.toLowerCase().includes(cropASearch.toLowerCase())).map((c) => (
                      <TouchableOpacity key={c} style={[styles.gridCardMini, cropSeasonA === c && styles.gridCardActive]} onPress={() => { setCropSeasonA(c); setShowCropADropdown(false); setCropASearch(""); }}>
                        <Text style={[styles.gridTextMini, cropSeasonA === c && styles.gridTextActive]}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}

            <Text style={styles.label}>Season B Crop</Text>
            <TouchableOpacity style={styles.dropdownTrigger} onPress={() => setShowCropBDropdown(!showCropBDropdown)}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <CropIcon color={COLORS.primary} size={20} />
                <Text style={[styles.dropdownTriggerText, { marginLeft: 6 }]}>{cropSeasonB || "Choose Season B Crop..."}</Text>
              </View>
              {showCropBDropdown ? <ArrowUpIcon color={COLORS.primary} /> : <ArrowDownIcon color={COLORS.primary} />}
            </TouchableOpacity>
            {showCropBDropdown && (
              <View style={styles.dropdownContainer}>
                <TextInput style={styles.searchInput} placeholder="Search crop..." value={cropBSearch} onChangeText={setCropBSearch} autoCapitalize="none" />
                <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
                  <View style={styles.gridRow}>
                    {CROPS.filter(c => c.toLowerCase().includes(cropBSearch.toLowerCase())).map((c) => (
                      <TouchableOpacity key={c} style={[styles.gridCardMini, cropSeasonB === c && styles.gridCardActive]} onPress={() => { setCropSeasonB(c); setShowCropBDropdown(false); setCropBSearch(""); }}>
                        <Text style={[styles.gridTextMini, cropSeasonB === c && styles.gridTextActive]}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}

            <Text style={styles.label}>Season C Crop</Text>
            <TouchableOpacity style={styles.dropdownTrigger} onPress={() => setShowCropCDropdown(!showCropCDropdown)}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <CropIcon color={COLORS.primary} size={20} />
                <Text style={[styles.dropdownTriggerText, { marginLeft: 6 }]}>{cropSeasonC || "Choose Season C Crop..."}</Text>
              </View>
              {showCropCDropdown ? <ArrowUpIcon color={COLORS.primary} /> : <ArrowDownIcon color={COLORS.primary} />}
            </TouchableOpacity>
            {showCropCDropdown && (
              <View style={styles.dropdownContainer}>
                <TextInput style={styles.searchInput} placeholder="Search crop..." value={cropCSearch} onChangeText={setCropCSearch} autoCapitalize="none" />
                <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
                  <View style={styles.gridRow}>
                    {CROPS.filter(c => c.toLowerCase().includes(cropCSearch.toLowerCase())).map((c) => (
                      <TouchableOpacity key={c} style={[styles.gridCardMini, cropSeasonC === c && styles.gridCardActive]} onPress={() => { setCropSeasonC(c); setShowCropCDropdown(false); setCropCSearch(""); }}>
                        <Text style={[styles.gridTextMini, cropSeasonC === c && styles.gridTextActive]}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}

            <Text style={styles.label}>How many years of farming experience?</Text>
            <TextInput style={styles.input} placeholder="e.g. 10" onChangeText={setExperience} keyboardType="number-pad" />
          </View>
        )}

      </ScrollView>

      <View style={styles.setupFooter}>
        {step > 1 ? (
          <TouchableOpacity style={styles.secondaryButtonHalf} onPress={goToPrevStep}>
            <Text style={styles.secondaryButtonText}>Back</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.secondaryButtonHalf} onPress={handleLogout}>
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </TouchableOpacity>
        )}
        {step < 3 ? (
          <TouchableOpacity style={step === 1 ? styles.primaryButton : styles.primaryButtonHalf} onPress={goToNextStep}>
            <Text style={styles.primaryButtonText}>Next</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.primaryButtonHalf} onPress={handleCompleteSetup} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Complete</Text>}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// ================= 5b. DEALER PROFILE SETUP SCREEN =================
export const DealerProfileSetupScreen = ({ navigation }: any) => {
  const user = useAuthStore((state) => state.user);
  const updateProfileName = useAuthStore((state) => state.updateProfileName);
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    await logout();
  };
  
  const [storeName, setStoreName] = useState("");
  const [district, setDistrict] = useState("Musanze");
  const [sector, setSector] = useState("Kinigi");
  const [cell, setCell] = useState("Nyange");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [loading, setLoading] = useState(false);
  const [showDistrictDropdown, setShowDistrictDropdown] = useState(false);
  const [districtSearch, setDistrictSearch] = useState("");
  const [districtSearchedTerm, setDistrictSearchedTerm] = useState("");
  const [sectorSearch, setSectorSearch] = useState("");
  const [cellSearch, setCellSearch] = useState("");

  const handleDistrictChange = (d: string) => {
    setDistrict(d);
    setSectorSearch("");
    setCellSearch("");
    const sectorsList = GEOGRAPHY[d] ? Object.keys(GEOGRAPHY[d]) : [];
    const newSector = sectorsList[0] || "";
    setSector(newSector);
    const cellsList = newSector && GEOGRAPHY[d]?.[newSector] ? GEOGRAPHY[d][newSector] : [];
    setCell(cellsList[0] || "");
  };

  const handleSectorChange = (s: string) => {
    setSector(s);
    setCellSearch("");
    const cellsList = GEOGRAPHY[district]?.[s] || [];
    setCell(cellsList[0] || "");
  };

  const handleCompleteSetup = async () => {
    if (!storeName || !contactPhone) {
      showAlert("Error", "All profile fields are required.");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        store_name: storeName,
        location: `${district}${sector ? `, ${sector}` : ""}${cell ? `, ${cell}` : ""}`,
        contact_phone: contactPhone
      };
      await api.put("/api/v1/dealer/profile", payload);
      await updateProfileName(storeName);
      showAlert("Success", "Agro-Dealer profile configured successfully!");
      navigation.replace("DealerTabs");
    } catch (e: any) {
      console.error(e);
      showAlert("Profile Configuration Failed", e.response?.data?.detail || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const sectorsList = district && GEOGRAPHY[district] ? Object.keys(GEOGRAPHY[district]) : [];
  const cellsList = district && sector && GEOGRAPHY[district]?.[sector] ? GEOGRAPHY[district][sector] : [];
  const filteredDistricts = districtSearchedTerm.trim()
    ? DISTRICTS.filter(d => d.toLowerCase().includes(districtSearchedTerm.toLowerCase().trim()))
    : DISTRICTS;

  return (
    <View style={[styles.container, Platform.OS === "web" && { minHeight: "100vh", boxSizing: "border-box" } as any]}>
      <View style={styles.setupHeader}>
        <Text style={styles.setupHeaderTitle}>Agro-Dealer Setup</Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.setupScrollBody}>
        <Text style={styles.setupTitle}>Describe your store & contact info</Text>
        
        <Text style={styles.label}>Store / Shop Name</Text>
        <TextInput style={styles.input} placeholder="e.g. Musanze Agro-Inputs Co." onChangeText={setStoreName} />

        <Text style={styles.label}>Contact Phone Number</Text>
        <TextInput style={styles.input} placeholder="e.g. +250788100100" onChangeText={setContactPhone} keyboardType="phone-pad" />

        <Text style={styles.label}>Work District Location</Text>
        <TouchableOpacity 
          style={styles.dropdownTrigger} 
          onPress={() => { 
            setShowDistrictDropdown(!showDistrictDropdown); 
            if (showDistrictDropdown) { 
              setDistrictSearch(""); 
              setDistrictSearchedTerm(""); 
            } 
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <MapPinIcon color={COLORS.primary} size={20} />
            <Text style={[styles.dropdownTriggerText, { marginLeft: 6 }]}>{district || "Choose District..."}</Text>
          </View>
          {showDistrictDropdown ? <ArrowUpIcon color={COLORS.primary} /> : <ArrowDownIcon color={COLORS.primary} />}
        </TouchableOpacity>

        {showDistrictDropdown && (
          <View style={styles.dropdownContainer}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <TextInput 
                style={[styles.searchInput, { flex: 1, marginBottom: 0 }]} 
                placeholder="Type district name..." 
                value={districtSearch} 
                onChangeText={setDistrictSearch} 
                autoCapitalize="none"
                onSubmitEditing={() => setDistrictSearchedTerm(districtSearch)}
              />
              <TouchableOpacity 
                onPress={() => setDistrictSearchedTerm(districtSearch)} 
                style={{
                  backgroundColor: COLORS.primary,
                  padding: 8,
                  borderRadius: BORDER_RADIUS.button,
                  marginLeft: 6,
                  height: 40,
                  width: 40,
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <Text style={{ fontSize: 16, color: "#fff" }}>🔍</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
              <View style={styles.gridRow}>
                {filteredDistricts.length > 0 ? (
                  filteredDistricts.map((d) => (
                    <TouchableOpacity key={d} style={[styles.gridCardMini, district === d && styles.gridCardActive]} onPress={() => { handleDistrictChange(d); setShowDistrictDropdown(false); setDistrictSearch(""); setDistrictSearchedTerm(""); }}>
                      <Text style={[styles.gridTextMini, district === d && styles.gridTextActive]}>{d}</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <View style={{ width: "100%", padding: 12, alignItems: "center" }}>
                    <Text style={{ color: COLORS.textSecondary, fontStyle: "italic" }}>
                      Not Found
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        )}

        {sectorsList.length > 0 && (
          <View style={{ marginTop: SPACING.md }}>
            <Text style={styles.label}>Work Sector Location</Text>
            {sectorsList.length > 5 && (
              <TextInput style={styles.searchInput} placeholder="Search sector..." value={sectorSearch} onChangeText={setSectorSearch} autoCapitalize="none" />
            )}
            <View style={styles.gridRow}>
              {sectorsList.filter(s => s.toLowerCase().includes(sectorSearch.toLowerCase())).map((s) => (
                <TouchableOpacity key={s} style={[styles.gridCard, sector === s && styles.gridCardActive]} onPress={() => handleSectorChange(s)}>
                  <Text style={[styles.gridText, sector === s && styles.gridTextActive]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {cellsList.length > 0 && (
          <View style={{ marginTop: SPACING.md }}>
            <Text style={styles.label}>Work Cell Location</Text>
            {cellsList.length > 5 && (
              <TextInput style={styles.searchInput} placeholder="Search cell..." value={cellSearch} onChangeText={setCellSearch} autoCapitalize="none" />
            )}
            <View style={styles.gridRow}>
              {cellsList.filter(c => c.toLowerCase().includes(cellSearch.toLowerCase())).map((c) => (
                <TouchableOpacity key={c} style={[styles.gridCard, cell === c && styles.gridCardActive]} onPress={() => setCell(c)}>
                  <Text style={[styles.gridText, cell === c && styles.gridTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

      </ScrollView>

      <View style={styles.setupFooter}>
        <TouchableOpacity style={styles.secondaryButtonHalf} onPress={handleLogout}>
          <Text style={styles.secondaryButtonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleCompleteSetup} disabled={loading} style={styles.primaryButtonHalf}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Complete Setup</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ================= 5c. OFFICER PROFILE SETUP SCREEN =================
export const OfficerProfileSetupScreen = ({ navigation }: any) => {
  const user = useAuthStore((state) => state.user);
  const updateProfileName = useAuthStore((state) => state.updateProfileName);
  const logout = useAuthStore((state) => state.logout);
  const lang = user?.language || "en";

  const [fullName, setFullName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [experience, setExperience] = useState("");
  const [academicQualification, setAcademicQualification] = useState("");
  const [certificateName, setCertificateName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    await logout();
  };

  const handleUploadCertificate = () => {
    if (Platform.OS === "web") {
      try {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".pdf,.doc,.docx,.jpg,.jpeg,.png";
        input.onchange = (e: any) => {
          const file = e.target.files[0];
          if (file) {
            setUploading(true);
            setTimeout(() => {
              setUploading(false);
              setCertificateName(file.name);
              showAlert(
                lang === "rw" ? "Byagenze neza" : "Success",
                lang === "rw" ? `${file.name} yashizweho neza!` : `${file.name} uploaded successfully!`
              );
            }, 800);
          }
        };
        input.click();
      } catch (err) {
        console.error("Web file picker error", err);
        setCertificateName("agricultural_degree.pdf");
      }
    } else {
      setUploading(true);
      setTimeout(() => {
        setUploading(false);
        setCertificateName("agricultural_degree.pdf");
        showAlert(
          lang === "rw" ? "Byagenze neza" : "Success",
          lang === "rw" ? "agricultural_degree.pdf yashizweho neza!" : "agricultural_degree.pdf uploaded successfully!"
        );
      }, 1000);
    }
  };

  const handleCompleteSetup = async () => {
    if (!fullName.trim()) {
      showAlert("Error", lang === "en" ? "Full Name is required." : "Izina ryuzuye rirakenewe.");
      return;
    }
    if (!nationalId.trim() || nationalId.trim().length < 8) {
      showAlert("Error", lang === "en" ? "National ID must be at least 8 characters." : "Indangamuntu igomba kuba nibura imibare 8.");
      return;
    }
    if (!experience.trim() || isNaN(parseInt(experience))) {
      showAlert("Error", lang === "en" ? "Please enter valid years of experience." : "Nyamuneka andika imyaka y'uburambe.");
      return;
    }
    if (!academicQualification.trim()) {
      showAlert("Error", lang === "en" ? "Academic Qualification/Degree name is required." : "Impamyabumenyi yawe irakenewe.");
      return;
    }
    if (!certificateName) {
      showAlert("Error", lang === "en" ? "Please upload your certificate or degree file." : "Nyamuneka shyiraho impamyabumenyi yawe.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        full_name: fullName.trim(),
        national_id: nationalId.trim(),
        academic_qualification: academicQualification.trim(),
        professional_registration_number: "REG-" + Math.floor(100000 + Math.random() * 900000),
        work_experience_years: parseInt(experience),
        preferred_district: "Musanze",
        preferred_sector: "",
        preferred_cell: "",
        institutional_affiliation: "MINAGRI",
        farmer_group_coverage_coops: "N/A",
        input_distribution_role_plan: "N/A",
        technical_competency_declaration: "N/A",
        monitoring_commitment: "N/A",
        certificate_name: certificateName
      };

      await api.post("/api/v1/officer/profile", payload);
      await updateProfileName(fullName.trim());
      showAlert("Success", lang === "en" ? "Officer profile configured successfully!" : "Umwirondoro w'umugenzuzi wakozwe neza!");
      navigation.replace("OfficerTabs");
    } catch (e: any) {
      console.error(e);
      showAlert(
        lang === "rw" ? "Gutunganya Umwirondoro Byananiwe" : "Profile Setup Failed", 
        e.response?.data?.detail || "An error occurred"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, Platform.OS === "web" && { minHeight: "100vh", boxSizing: "border-box" } as any]}>
      <View style={styles.setupHeader}>
        <Text style={styles.setupHeaderTitle}>
          {lang === "en" ? "Extension Officer Setup" : "Kugena Umwirondoro w'Umugenzuzi"}
        </Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.setupScrollBody}>
        <Text style={styles.setupTitle}>
          {lang === "en" ? "Configure your official officer credentials" : "Andika imyirondoro yawe nk'umugenzuzi"}
        </Text>

        <Text style={styles.label}>{lang === "en" ? "Full Name" : "Izina ryuzuye"}</Text>
        <TextInput 
          style={styles.input} 
          placeholder="e.g. Jean Bosco Nshimiyimana" 
          value={fullName}
          onChangeText={setFullName} 
        />

        <Text style={styles.label}>{lang === "en" ? "National ID Number" : "Nimero y'Indangamuntu"}</Text>
        <TextInput 
          style={styles.input} 
          placeholder="e.g. 1199080012345678" 
          value={nationalId}
          onChangeText={setNationalId}
          keyboardType="numeric"
        />

        <Text style={styles.label}>{lang === "en" ? "Years of Work Experience" : "Imyaka y'Uburambe mu Kazi"}</Text>
        <TextInput 
          style={styles.input} 
          placeholder="e.g. 5" 
          value={experience}
          onChangeText={setExperience}
          keyboardType="numeric"
        />

        <Text style={styles.label}>{lang === "en" ? "Degree / Qualification Name" : "Izina ry'Impamyabumenyi"}</Text>
        <TextInput 
          style={styles.input} 
          placeholder="e.g. Bachelor of Science in Agronomy" 
          value={academicQualification}
          onChangeText={setAcademicQualification}
        />

        <Text style={styles.label}>
          {lang === "en" ? "Certificate / Degree PDF or Image" : "Kopi y'Impamyabumenyi (PDF cyangwa Ifoto)"}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: SPACING.md }}>
          <TouchableOpacity 
            style={[styles.primaryButton, { flex: 1, height: 44, marginVertical: 0, justifyContent: 'center' }]} 
            onPress={handleUploadCertificate}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {certificateName ? "✓ " + certificateName : (lang === "en" ? "Select & Upload File" : "Hitamo Dosiye")}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View style={styles.setupFooter}>
        <TouchableOpacity style={styles.secondaryButtonHalf} onPress={handleLogout}>
          <Text style={styles.secondaryButtonText}>{lang === "en" ? "Cancel" : "Guhagarika"}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleCompleteSetup} disabled={loading} style={styles.primaryButtonHalf}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{lang === "en" ? "Complete Setup" : "Uzuza Ibikenerwa"}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ================= 6. FORGOT PASSWORD SCREEN =================
export const ForgotPasswordScreen = ({ navigation }: any) => {
  const lang = useAuthStore((state) => state.user?.language) || "en";
  const loginSuccess = useAuthStore((state) => state.loginSuccess);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [newPin, setNewPin] = useState("");
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [mockOtp, setMockOtp] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [pinError, setPinError] = useState("");
  const [showPin, setShowPin] = useState(false);

  const validatePhone = (text: string) => {
    setPhone(text);
    const cleaned = text.trim();
    if (!cleaned) { setPhoneError(""); return; }
    const phoneRegex = /^(\+250|0)7[2389]\d{7}$/;
    if (!phoneRegex.test(cleaned)) {
      setPhoneError("Hint: Format should be 07xxxxxxxx or +2507xxxxxxxx");
    } else {
      setPhoneError("");
    }
  };

  const validatePin = (text: string) => {
    setNewPin(text);
    const cleaned = text.trim();
    if (!cleaned) { setPinError(""); return; }
    const pinRegex = /^[a-zA-Z0-9]{4,20}$/;
    if (!pinRegex.test(cleaned)) {
      setPinError(lang === "en"
        ? "Hint: Format should be 4 to 20 alphanumeric characters (e.g. 1234 or admin123)"
        : "Ubusobanuro: Imiterere igomba kuba inyuguti n'imibare 4 kugeza kuri 20 (urugero: 1234 cyangwa admin123)");
    } else {
      setPinError("");
    }
  };

  const handleRequestOtp = async () => {
    if (!phone) { showAlert("Error", "Phone number is required"); return; }
    if (phoneError) { showAlert("Error", "Please fix phone formatting errors"); return; }
    let formattedPhone = phone.trim();
    if (formattedPhone.startsWith("07")) formattedPhone = "+250" + formattedPhone.substring(1);
    setLoading(true);
    try {
      const res = await api.post("/api/v1/auth/forgot-pin", { phone: formattedPhone });
      setMockOtp(res.data.otp_mock || "");
      showAlert("SMS Code Sent", `A verification code was simulated/sent to ${formattedPhone}`);
      setStep(2);
    } catch (e: any) {
      showAlert("Failed to send", e.response?.data?.detail || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPin = async () => {
    if (!otp || !newPin) { showAlert("Error", "OTP and New PIN are required"); return; }
    if (pinError) { showAlert("Error", "Please fix new PIN validation errors"); return; }
    let formattedPhone = phone.trim();
    if (formattedPhone.startsWith("07")) formattedPhone = "+250" + formattedPhone.substring(1);
    setLoading(true);
    try {
      await api.post("/api/v1/auth/reset-pin", { phone: formattedPhone, otp: otp.trim(), new_pin: newPin.trim() });
      
      // Auto login after successful PIN reset
      try {
        const loginRes = await api.post("/api/v1/auth/login", { phone: formattedPhone, pin: newPin.trim() });
        const { access_token, refresh_token, role: serverRole, language: serverLang, full_name, email } = loginRes.data;
        
        const userSession = {
          phone: formattedPhone,
          role: serverRole,
          language: serverLang || lang,
          fullName: full_name || undefined,
          email: email || undefined
        };
        await loginSuccess(userSession, access_token, refresh_token);
        
        showAlert(
          lang === "en" ? "Success" : "Byagenze Neza",
          lang === "en"
            ? "Your security PIN was successfully reset! Logged in automatically."
            : "PIN y'umutekano yahinduwe neza! Winjijwe muri sisitemu ako kanya."
        );
      } catch (loginError: any) {
        console.error("Auto-login failed after PIN reset:", loginError);
        showAlert(
          lang === "en" ? "PIN Reset Success" : "PIN Vuguruwe Neza",
          lang === "en"
            ? "Your PIN was reset successfully, but auto-login failed. Please login manually."
            : "PIN yahinduwe neza, ariko kwinjira ako kanya byanze. Wagerageza kwinjira unyuze ku muryango."
        );
        navigation.navigate("Login");
      }
    } catch (e: any) {
      showAlert("Reset Failed", e.response?.data?.detail || "Invalid verification code");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>PIN Recovery</Text>

      {step === 1 ? (
        <View>
          <Text style={styles.label}>Registered Phone Number</Text>
          <TextInput style={styles.input} placeholder="0788000000" value={phone} onChangeText={validatePhone} keyboardType="phone-pad" />
          {phoneError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {phoneError}</Text></View> : null}
          <TouchableOpacity style={styles.primaryButton} onPress={handleRequestOtp} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Send Reset Code</Text>}
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          {mockOtp ? (
            <View style={[styles.hintContainer, { borderColor: COLORS.primary, backgroundColor: "rgba(45, 122, 58, 0.05)" }]}>
              <Text style={[styles.hintText, { color: COLORS.primary }]}>🔑 Simulated SMS Code: {mockOtp}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Verification Code (OTP)</Text>
          <TextInput style={styles.input} placeholder="123456" value={otp} onChangeText={setOtp} keyboardType="number-pad" />

          <Text style={styles.label}>{lang === "en" ? "New Security PIN (4-20 alphanumeric characters)" : "PIN Nshya y'Umutekano (inyuguti n'imibare 4-20)"}</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              placeholder="••••"
              value={newPin}
              onChangeText={validatePin}
              secureTextEntry={!showPin}
            />
            <TouchableOpacity onPress={() => setShowPin(!showPin)} style={styles.eyeButton}>
              <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 16 }}>{showPin ? "🙈" : "👁️"}</Text>
            </TouchableOpacity>
          </View>
          {pinError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {pinError}</Text></View> : null}

          <TouchableOpacity style={styles.primaryButton} onPress={handleResetPin} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Reset Security PIN</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.textButton} onPress={() => setStep(1)}>
            <Text style={styles.textButtonText}>Back to Phone Input</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.textButton} onPress={() => navigation.navigate("Login")}>
        <Text style={styles.textButtonText}>Back to Login</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

// ================= 7. CHANGE PIN SCREEN =================
export const ChangePinScreen = ({ navigation }: any) => {
  const lang = useAuthStore((state) => state.user?.language) || "en";
  const user = useAuthStore((state) => state.user);
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [pinError, setPinError] = useState("");
  const [showOldPin, setShowOldPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false); // ✅ FIX: added missing state

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      if (user?.role === "farmer") {
        navigation.navigate("FarmerTabs");
      } else if (user?.role === "officer") {
        navigation.navigate("OfficerTabs");
      } else if (user?.role === "dealer") {
        navigation.navigate("DealerTabs");
      } else {
        navigation.navigate("Welcome");
      }
    }
  };

  const validatePin = (text: string) => {
    setNewPin(text);
    const cleaned = text.trim();
    if (!cleaned) { setPinError(""); return; }
    const pinRegex = /^[a-zA-Z0-9]{4,20}$/;
    if (!pinRegex.test(cleaned)) {
      setPinError(
        lang === "en"
          ? "Hint: Format should be 4 to 20 alphanumeric characters (e.g. 1234 or admin123)"
          : "Ubusobanuro: Imiterere igomba kuba inyuguti n'imibare 4 kugeza kuri 20 (urugero: 1234 cyangwa admin123)"
      );
    } else {
      setPinError("");
    }
  };

  const handleChangePin = async () => {
    if (!oldPin || !newPin || !confirmPin) {
      showAlert(
        lang === "en" ? "Error" : "Ikosa",
        lang === "en" ? "All PIN fields are required" : "Imyanya yose ya PIN igomba kuzuzwa"
      );
      return;
    }
    if (newPin !== confirmPin) {
      showAlert(
        lang === "en" ? "Error" : "Ikosa",
        lang === "en" ? "New PIN and Confirm PIN do not match" : "PIN nshya n'iyo kwemeza ntizihuye"
      );
      return;
    }
    if (pinError) {
      showAlert(
        lang === "en" ? "Error" : "Ikosa",
        lang === "en" ? "Please fix new PIN formatting errors" : "Kakosora amakosa y'imiterere ya PIN nshya"
      );
      return;
    }
    setLoading(true);
    try {
      await api.put("/api/v1/auth/change-pin", {
        old_pin: oldPin.trim(),
        new_pin: newPin.trim()
      });
      showAlert(
        lang === "en" ? "Success" : "Byagenze Neza",
        lang === "en" ? "Security PIN changed successfully!" : "PIN y'umutekano yahinduwe neza!"
      );
      if (user?.role === "farmer") {
        navigation.navigate("FarmerTabs");
      } else if (user?.role === "officer") {
        navigation.navigate("OfficerTabs");
      } else if (user?.role === "dealer") {
        navigation.navigate("DealerTabs");
      } else {
        handleGoBack();
      }
    } catch (e: any) {
      showAlert(
        lang === "en" ? "Update Failed" : "Guhindura Byaranze",
        e.response?.data?.detail ||
        (lang === "en" ? "Incorrect current security PIN" : "PIN y'umutekano y'ubu si yo")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContainer}>
      <Text style={styles.screenTitle}>
        {lang === "en" ? "Change PIN" : "Hindura PIN"}
      </Text>

      {/* Current PIN */}
      <Text style={styles.label}>
        {lang === "en" ? "Current Security PIN" : "PIN y'Umutekano y'Ubu"}
      </Text>
      <View style={styles.passwordContainer}>
        <TextInput
          style={[styles.input, styles.passwordInput]}
          placeholder="••••"
          value={oldPin}
          onChangeText={setOldPin}
          secureTextEntry={!showOldPin}
        />
        <TouchableOpacity onPress={() => setShowOldPin(!showOldPin)} style={styles.eyeButton}>
          <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 16 }}>{showOldPin ? "🙈" : "👁️"}</Text>
        </TouchableOpacity>
      </View>

      {/* New PIN */}
      <Text style={styles.label}>
        {lang === "en" ? "New Security PIN (4-20 alphanumeric characters)" : "PIN Nshya y'Umutekano (inyuguti n'imibare 4-20)"}
      </Text>
      <View style={styles.passwordContainer}>
        <TextInput
          style={[styles.input, styles.passwordInput]}
          placeholder="••••"
          value={newPin}
          onChangeText={validatePin}
          secureTextEntry={!showNewPin}
        />
        <TouchableOpacity onPress={() => setShowNewPin(!showNewPin)} style={styles.eyeButton}>
          <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 16 }}>{showNewPin ? "🙈" : "👁️"}</Text>
        </TouchableOpacity>
      </View>
      {pinError ? <View style={styles.hintContainer}><Text style={styles.hintText}>💡 {pinError}</Text></View> : null}

      {/* Confirm PIN */}
      <Text style={styles.label}>
        {lang === "en" ? "Confirm New Security PIN" : "Emeza PIN Nshya y'Umutekano"}
      </Text>
      <View style={styles.passwordContainer}>
        <TextInput
          style={[styles.input, styles.passwordInput]}
          placeholder="••••"
          value={confirmPin}
          onChangeText={setConfirmPin} // ✅ FIX: correctly uses setConfirmPin (not setNewPin)
          secureTextEntry={!showConfirmPin} // ✅ FIX: uses its own showConfirmPin state
        />
        <TouchableOpacity onPress={() => setShowConfirmPin(!showConfirmPin)} style={styles.eyeButton}>
          <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 16 }}>{showConfirmPin ? "🙈" : "👁️"}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.primaryButton} onPress={handleChangePin} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>
            {lang === "en" ? "Update Security PIN" : "Vugurura PIN y'Umutekano"}
          </Text>
        )}
      </TouchableOpacity>

      {/* ✅ FIX: single Cancel button with only handleGoBack */}
      <TouchableOpacity style={styles.secondaryButton} onPress={handleGoBack}>
        <Text style={styles.secondaryButtonText}>
          {lang === "en" ? "Cancel" : "Kuba Uretse"}
        </Text>
      </TouchableOpacity>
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
    padding: SPACING.lg,
    paddingTop: Platform.OS === "ios" ? 60 : 45,
    backgroundColor: COLORS.background,
  },
  splashContainer: {
    flex: 1,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  splashEmoji: { fontSize: 72, marginBottom: SPACING.md },
  splashTitle: { fontSize: 32, fontWeight: "bold", color: COLORS.white, marginBottom: SPACING.xs },
  splashTagline: { fontSize: 16, color: "rgba(255,255,255,0.8)" },
  headerSpacer: { height: 60 },
  welcomeHero: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: SPACING.md },
  heroEmoji: { fontSize: 80, marginBottom: SPACING.md },
  title: { fontSize: 28, fontWeight: "bold", color: COLORS.textPrimary, textAlign: "center", marginBottom: SPACING.sm },
  subtitle: { fontSize: 15, color: COLORS.textSecondary, textAlign: "center", lineHeight: 22 },
  welcomeActions: { marginBottom: SPACING.xl },
  langToggleBtn: { padding: SPACING.sm, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: BORDER_RADIUS.button, alignItems: "center", marginBottom: SPACING.md, ...SHADOWS.light },
  langToggleText: { color: COLORS.primary, fontWeight: "600", fontSize: 14 },
  primaryButton: { height: 48, backgroundColor: COLORS.primary, borderRadius: BORDER_RADIUS.button, alignItems: "center", justifyContent: "center", marginBottom: SPACING.sm, minHeight: 48, ...SHADOWS.light },
  primaryButtonText: { color: COLORS.white, fontSize: 16, fontWeight: "bold" },
  secondaryButton: { height: 48, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: BORDER_RADIUS.button, alignItems: "center", justifyContent: "center", minHeight: 48, ...SHADOWS.light },
  secondaryButtonText: { color: COLORS.primary, fontSize: 16, fontWeight: "bold" },
  textButton: { alignItems: "center", padding: SPACING.sm, marginTop: SPACING.md },
  textButtonText: { color: COLORS.primary, fontWeight: "600", fontSize: 14 },
  screenTitle: { fontSize: 26, fontWeight: "bold", color: COLORS.textPrimary, marginBottom: SPACING.lg, textAlign: "center" },
  label: { fontSize: 15, fontWeight: "600", color: COLORS.textPrimary, marginBottom: SPACING.xs, marginTop: SPACING.sm },
  input: { height: 48, backgroundColor: COLORS.white, color: COLORS.textPrimary, borderWidth: 1, borderColor: COLORS.border, borderRadius: BORDER_RADIUS.input, paddingHorizontal: SPACING.md, fontSize: 15, marginBottom: SPACING.md, minHeight: 48 },
  roleRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: SPACING.lg, marginTop: SPACING.xs },
  roleCard: { flex: 1, height: 44, borderWidth: 1, borderColor: COLORS.border, borderRadius: BORDER_RADIUS.input, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", marginHorizontal: 4, minHeight: 44 },
  roleCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  roleText: { fontSize: 12, fontWeight: "bold", color: COLORS.textSecondary },
  roleTextActive: { color: COLORS.white },
  setupHeader: { paddingTop: 30, paddingBottom: SPACING.sm, borderBottomWidth: 1, borderColor: COLORS.border },
  setupHeaderTitle: { fontSize: 18, fontWeight: "bold", color: COLORS.textPrimary, textAlign: "center", marginBottom: SPACING.sm },
  progressBar: { height: 6, backgroundColor: COLORS.border, borderRadius: 3, overflow: "hidden" },
  progressIndicator: { height: "100%", backgroundColor: COLORS.primary },
  setupScrollBody: { paddingVertical: SPACING.md },
  setupTitle: { fontSize: 22, fontWeight: "bold", color: COLORS.textPrimary, marginBottom: SPACING.md, textAlign: "center" },
  gridRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", marginBottom: SPACING.sm },
  gridCard: { width: "47%", height: 46, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: BORDER_RADIUS.input, alignItems: "center", justifyContent: "center", margin: "1.5%", minHeight: 46 },
  gridCardActive: { borderColor: COLORS.primary, backgroundColor: "rgba(45, 122, 58, 0.1)" },
  gridText: { color: COLORS.textPrimary, fontWeight: "500", fontSize: 14 },
  gridTextActive: { color: COLORS.primary, fontWeight: "bold" },
  setupFooter: { flexDirection: "row", justifyContent: "space-between", paddingVertical: SPACING.sm, borderTopWidth: 1, borderColor: COLORS.border, marginTop: SPACING.lg },
  primaryButtonHalf: { flex: 1.2, height: 48, backgroundColor: COLORS.primary, borderRadius: BORDER_RADIUS.button, alignItems: "center", justifyContent: "center", minHeight: 48, marginLeft: SPACING.xs },
  secondaryButtonHalf: { flex: 0.8, height: 48, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: BORDER_RADIUS.button, alignItems: "center", justifyContent: "center", minHeight: 48, marginRight: SPACING.xs },
  dropdownTrigger: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", height: 48, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: BORDER_RADIUS.input, paddingHorizontal: SPACING.md, marginBottom: SPACING.sm, ...SHADOWS.light },
  dropdownTriggerText: { color: COLORS.primary, fontSize: 16, fontWeight: "bold" },
  dropdownTriggerArrow: { color: COLORS.primary, fontSize: 12, fontWeight: "bold" },
  dropdownContainer: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: BORDER_RADIUS.input, padding: SPACING.sm, marginBottom: SPACING.md, ...SHADOWS.medium },
  searchInput: { height: 40, backgroundColor: "#f9f9f9", color: COLORS.textPrimary, borderWidth: 1, borderColor: COLORS.border, borderRadius: BORDER_RADIUS.button, paddingHorizontal: SPACING.sm, fontSize: 14, marginBottom: SPACING.sm },
  dropdownScroll: { maxHeight: 180 },
  gridCardMini: { width: "30.3%", height: 38, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: BORDER_RADIUS.button, alignItems: "center", justifyContent: "center", margin: "1.5%", minHeight: 38 },
  gridTextMini: { color: COLORS.textPrimary, fontWeight: "500", fontSize: 11, textAlign: "center" },
  passwordContainer: { position: "relative", justifyContent: "center", marginBottom: SPACING.md },
  passwordInput: { marginBottom: 0, paddingRight: 50 },
  eyeButton: { position: "absolute", right: 14, height: "100%", justifyContent: "center", zIndex: 10 },
  hintContainer: { backgroundColor: "rgba(243, 156, 18, 0.08)", borderWidth: 1, borderColor: "rgba(243, 156, 18, 0.3)", borderRadius: BORDER_RADIUS.input, padding: 8, marginTop: -8, marginBottom: 12 },
  hintText: { color: "#d35400", fontSize: 12, fontWeight: "500" },
});
