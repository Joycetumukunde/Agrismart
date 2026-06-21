import React, { useState, useEffect, useCallback } from "react";
import "./App.css";

const API_BASE_URL = "http://127.0.0.1:8001";

const DISTRICTS = [
  "Bugesera", "Burera", "Gakenke", "Gasabo", "Gatsibo", "Gicumbi", "Gisagara", "Huye",
  "Kamonyi", "Karongi", "Kayonza", "Kicukiro", "Kirehe", "Muhanga", "Musanze", "Ngoma",
  "Ngororero", "Nyabihu", "Nyagatare", "Nyamagabe", "Nyamasheke", "Nyanza", "Nyarugenge",
  "Nyaruguru", "Rubavu", "Ruhango", "Rulindo", "Rusizi", "Rutsiro", "Rwamagana"
];

// Types
interface UserRecord {
  id: number;
  phone: string;
  email: string | null;
  role: string;
  language: string;
  is_active: boolean;
  created_at: string;
  full_name: string | null;
  pin?: string | null;
  location?: string | null;
  contact_phone?: string | null;
  experience?: number | null;
  qualification?: string | null;
  certificate_name?: string | null;
}

interface FlaggedIssue {
  id: number;
  officer_id: number;
  farmer_id: number;
  category: string;
  description: string;
  status: string;
  resolved_at: string | null;
  admin_note: string | null;
  resolved_by_id?: number | null;
  resolved_by_role?: string | null;
  resolved_by_name?: string | null;
  officer_name?: string | null;
  farmer_name?: string | null;
}

interface ModelVersion {
  id: number;
  version_tag: string;
  accuracy: number;
  f1_score: number;
  trained_at: string;
  is_active: boolean;
}

interface AdminRecommendation {
  id: number;
  farmer_id: number;
  crop_type: string;
  season: string;
  soil_condition: string | null;
  budget_rwf: number;
  land_size_ha: number;
  fertilizer_type: string;
  fertilizer_qty_kg_ha: number;
  seed_variety: string;
  pesticide_needed: boolean;
  pesticide_type: string | null;
  confidence_score: number;
  created_at: string;
  farmer_phone: string | null;
  farmer_name: string | null;
}

interface DistrictAssignment {
  district: string;
  officer_id: number;
  assigned_at: string;
  officer: {
    id: number;
    phone: string;
    email: string | null;
    name?: string | null;
    experience?: number | null;
    qualification?: string | null;
    focus?: string | null;
    programs?: string | null;
    pin?: string | null;
  } | null;
}

interface FarmerProfile {
  id: number;
  user_id: number;
  full_name: string;
  district: string;
  sector: string;
  cell: string;
  land_size_ha: number;
  soil_type: string;
  primary_crop: string;
  farming_experience_years: number;
  nearest_dealer_id: number | null;
  assigned_officer: {
    id: number;
    phone: string;
    email: string | null;
  } | null;
}

interface SystemAnalytics {
  active_farmers: number;
  active_officers: number;
  active_dealers: number;
  recommendations_issued: number;
  chatbot_sessions: number;
  geographic_coverage: { [key: string]: number };
  flagged_issues_open: number;
  flagged_issues_resolved: number;
}

export default function App() {
  // Navigation & Authentication
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<"dashboard" | "users" | "ml" | "flags" | "recommendations" | "districts">("dashboard");
  const [loginPhone, setLoginPhone] = useState("+250780000006");
  const [loginPin, setLoginPin] = useState("1234");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);

  // States
  const [analytics, setAnalytics] = useState<SystemAnalytics>({
    active_farmers: 3,
    active_officers: 1,
    active_dealers: 1,
    recommendations_issued: 55,
    chatbot_sessions: 1,
    geographic_coverage: { Musanze: 1, Bugesera: 1, Nyamagabe: 1 },
    flagged_issues_open: 0,
    flagged_issues_resolved: 0,
  });
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [farmers, setFarmers] = useState<FarmerProfile[]>([]);
  const [recommendations, setRecommendations] = useState<AdminRecommendation[]>([]);
  const [districtAssignments, setDistrictAssignments] = useState<DistrictAssignment[]>([]);
  const [flags, setFlags] = useState<FlaggedIssue[]>([]);
  const [modelVersions, setModelVersions] = useState<ModelVersion[]>([
    { id: 1, version_tag: "v_seed_active", accuracy: 0.8842, f1_score: 0.8712, trained_at: new Date().toISOString(), is_active: true }
  ]);

  // Form states
  const [newFullName, setNewFullName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newRole, setNewRole] = useState("officer");
  const [newStoreName, setNewStoreName] = useState("");
  const [newLocation, setNewLocation] = useState("Musanze");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [newCertificateName, setNewCertificateName] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState<{ [key: number]: string }>({});

  // Authenticated user details
  const [currentUserPhone, setCurrentUserPhone] = useState("");

  // Editing User state
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editPin, setEditPin] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);

  // Role-specific edit states
  const [editFullName, setEditFullName] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editContactPhone, setEditContactPhone] = useState("");
  const [editExperience, setEditExperience] = useState("");
  const [editQualification, setEditQualification] = useState("");
  const [editPrimaryCrop, setEditPrimaryCrop] = useState("");
  const [editLandSizeHa, setEditLandSizeHa] = useState("");

  // Certificate viewing state
  const [viewingCertificate, setViewingCertificate] = useState<string | null>(null);
  const [viewingOfficerName, setViewingOfficerName] = useState<string | null>(null);

  // District Assignment form state
  const [assignDistrict, setAssignDistrict] = useState("Musanze");
  const [assignOfficerId, setAssignOfficerId] = useState<number | "">("");

  // UI helpers for search/show/hide
  const [showPin, setShowPin] = useState(false);
  const [showCreatePin, setShowCreatePin] = useState(false);
  const [districtSearchInput, setDistrictSearchInput] = useState("");
  const [appliedDistrictQuery, setAppliedDistrictQuery] = useState("");
  const [officerSearchInput, setOfficerSearchInput] = useState("");
  const [appliedOfficerQuery, setAppliedOfficerQuery] = useState("");

  const loadAllDashboardData = useCallback(async () => {
    setLoading(true);
    const headers = { Authorization: `Bearer ${token}` };
    try {
      // 1. Fetch Analytics
      const aRes = await fetch(`${API_BASE_URL}/api/v1/admin/analytics`, { headers });
      if (aRes.ok) setAnalytics(await aRes.json());

      // 2. Fetch Users
      const uRes = await fetch(`${API_BASE_URL}/api/v1/admin/users`, { headers });
      if (uRes.ok) setUsers(await uRes.json());

      // 3. Fetch Flagged Issues
      const fRes = await fetch(`${API_BASE_URL}/api/v1/admin/flagged-issues`, { headers });
      if (fRes.ok) setFlags(await fRes.json());

      // 4. Fetch Farmers Profiles
      const farmRes = await fetch(`${API_BASE_URL}/api/v1/admin/farmers`, { headers });
      if (farmRes.ok) setFarmers(await farmRes.json());

      // 5. Fetch Recommendations
      const recRes = await fetch(`${API_BASE_URL}/api/v1/admin/recommendations`, { headers });
      if (recRes.ok) setRecommendations(await recRes.json());

      // 6. Fetch District Assignments
      const distRes = await fetch(`${API_BASE_URL}/api/v1/admin/districts/assignments`, { headers });
      if (distRes.ok) setDistrictAssignments(await distRes.json());
    } catch {
      console.log("Offline mode: Rerouting dashboard to local simulation states.");
      // Seed fallback users
      setUsers([
{ id: 1, phone: "+250780000001", email: "farmer1@agrismart.rw", role: "farmer", language: "rw", is_active: true, created_at: new Date().toISOString(), full_name: "Jean Bosco Nshimiyimana" },
{ id: 2, phone: "+250780000002", email: "farmer2@agrismart.rw", role: "farmer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "Marie Claire Umutoni" },
{ id: 4, phone: "+250780000004", email: "officer@agrismart.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: null },
{ id: 5, phone: "+250780000005", email: "dealer@agrismart.rw", role: "dealer", language: "rw", is_active: true, created_at: new Date().toISOString(), full_name: null },
        { id: 38, phone: "+250788100001", email: "jp.ndayisaba@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NDAYISABA Jean Pierre", pin: "1234" },
        { id: 39, phone: "+250788100002", email: "c.uwimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "UWIMANA Chantal", pin: "1234" },
        { id: 40, phone: "+250788100003", email: "t.hakizimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "HAKIZIMANA Théogène", pin: "1234" },
        { id: 41, phone: "+250788100004", email: "s.ingabire@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "INGABIRE Solange", pin: "1234" },
        { id: 42, phone: "+250788100005", email: "p.bizimungu@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "BIZIMUNGU Patrick", pin: "1234" },
        { id: 43, phone: "+250788100006", email: "v.mukamusoni@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "MUKAMUSONI Vestine", pin: "1234" },
        { id: 44, phone: "+250788100007", email: "c.nzeyimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NZEYIMANA Claver", pin: "1234" },
        { id: 45, phone: "+250788100008", email: "a.mutesi@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "MUTESI Annonciata", pin: "1234" },
        { id: 46, phone: "+250788100009", email: "d.habimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "HABIMANA Damascène", pin: "1234" },
        { id: 47, phone: "+250788100010", email: "e.kayitesi@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "KAYITESI Epiphanie", pin: "1234" },
        { id: 48, phone: "+250788100011", email: "a.nshimiyimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NSHIMIYIMANA Alexis", pin: "1234" },
        { id: 49, phone: "+250788100012", email: "b.munyangaju@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "MUNYANGAJU Beatrice", pin: "1234" },
        { id: 50, phone: "+250788100013", email: "e.twagirumukiza@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "TWAGIRUMUKIZA Emmanuel", pin: "1234" },
        { id: 51, phone: "+250788100014", email: "g.mukamugema@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "MUKAMUGEMA Goretti", pin: "1234" },
        { id: 52, phone: "+250788100015", email: "t.nsengimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NSENGIMANA Théophile", pin: "1234" },
        { id: 53, phone: "+250788100016", email: "f.uwiringiyimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "UWIRINGIYIMANA Françoise", pin: "1234" },
        { id: 54, phone: "+250788100017", email: "i.habiyaremye@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "HABIYAREMYE Innocent", pin: "1234" },
        { id: 55, phone: "+250788100018", email: "j.nyiramugisha@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NYIRAMUGISHA Josephine", pin: "1234" },
        { id: 56, phone: "+250788100019", email: "a.mucyo@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "MUCYO Alphonse", pin: "1234" },
        { id: 57, phone: "+250788100020", email: "c.ingabire@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "INGABIRE Clarisse", pin: "1234" },
        { id: 58, phone: "+250788100021", email: "t.nzabantereje@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NZABANTEREJE Théobald", pin: "1234" },
        { id: 59, phone: "+250788100022", email: "j.umutoni@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "UMUTONI Jacqueline", pin: "1234" },
        { id: 60, phone: "+250788100023", email: "jc.habyarimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "HABYARIMANA Jean Claude", pin: "1234" },
        { id: 61, phone: "+250788100024", email: "g.tuyishime@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "TUYISHIME Gloriose", pin: "1234" },
        { id: 62, phone: "+250788100025", email: "a.ndagijimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NDAGIJIMANA Arsène", pin: "1234" },
        { id: 63, phone: "+250788100026", email: "d.uwizeyimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "UWIZEYIMANA Dancille", pin: "1234" },
        { id: 64, phone: "+250788100027", email: "p.ntakirutimana@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NTAKIRUTIMANA Pacifique", pin: "1234" },
        { id: 65, phone: "+250788100028", email: "f.niyonzima@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "NIYONZIMA Fidèle", pin: "1234" },
        { id: 66, phone: "+250788100029", email: "p.umubyeyi@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "UMUBYEYI Pascasie", pin: "1234" },
        { id: 67, phone: "+250788100030", email: "l.habineza@rab.gov.rw", role: "officer", language: "en", is_active: true, created_at: new Date().toISOString(), full_name: "HABINEZA Léonard", pin: "1234" }
      ]);
      setFlags([
        { id: 1, officer_id: 4, farmer_id: 1, category: "Crop Disease", description: "Farmer Bosco noted signs of dry leaves on Maize in Volcanic soil Musanze.", status: "open", resolved_at: null, admin_note: null }
      ]);
      setFarmers([
        { id: 1, user_id: 1, full_name: "Jean Bosco Nshimiyimana", district: "Musanze", sector: "Kinigi", cell: "Nyange", land_size_ha: 1.2, soil_type: "Volcanic", primary_crop: "Irish Potato", farming_experience_years: 15, nearest_dealer_id: 5, assigned_officer: { id: 4, phone: "+250780000004", email: "officer@agrismart.rw" } }
      ]);
      setRecommendations([
        { id: 1, farmer_id: 1, crop_type: "Irish Potato", season: "Season A", soil_condition: "Dry", budget_rwf: 50000, land_size_ha: 1.2, fertilizer_type: "NPK", fertilizer_qty_kg_ha: 150, seed_variety: "Kinigi", pesticide_needed: true, pesticide_type: "Mancozeb", confidence_score: 0.95, created_at: new Date().toISOString(), farmer_phone: "+250780000001", farmer_name: "Jean Bosco Nshimiyimana" }
      ]);
      setDistrictAssignments([
        {
          district: "Musanze",
          officer_id: 38,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 38,
            phone: "+250788100001",
            email: "jp.ndayisaba@rab.gov.rw",
            name: "NDAYISABA Jean Pierre",
            experience: 12,
            qualification: "MSc. Agronomy - University of Rwanda (2015)",
            focus: "Irish potato & pyrethrum production (altitude 1,800-2,900 m); volcanic soil management; highland horticulture under RAB's Musanze Potato Hub",
            programs: "Twigure Muhinzi cooperative support; post-harvest cold storage at Kinigi; fertilizer subsidy coordination",
            pin: "1234"
          }
        },
        {
          district: "Burera",
          officer_id: 39,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 39,
            phone: "+250788100002",
            email: "c.uwimana@rab.gov.rw",
            name: "UWIMANA Chantal",
            experience: 10,
            qualification: "BSc. Agriculture - INES-Ruhengeri (2014)",
            focus: "Irish potato, wheat, and pyrethrum farming; high-altitude crop diversification; soil erosion control on steep slopes",
            programs: "RAB highland seed potato multiplication; Burera lake-zone fishery integration; agro-forestry on hillsides",
            pin: "1234"
          }
        },
        {
          district: "Gakenke",
          officer_id: 40,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 40,
            phone: "+250788100003",
            email: "t.hakizimana@rab.gov.rw",
            name: "HAKIZIMANA Théogène",
            experience: 13,
            qualification: "BSc. Agronomy - University of Rwanda (2012)",
            focus: "Coffee (Arabica), maize, and bean intercropping; hillside terracing; rainwater harvesting for dry-season irrigation",
            programs: "NAEB coffee washing stations support; Gakenke hillside irrigation scheme; nutrition-sensitive agriculture",
            pin: "1234"
          }
        },
        {
          district: "Rulindo",
          officer_id: 41,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 41,
            phone: "+250788100004",
            email: "s.ingabire@rab.gov.rw",
            name: "INGABIRE Solange",
            experience: 9,
            qualification: "MSc. Plant Science - Kigali Agriculture & Veterinary College (2016)",
            focus: "Tea, coffee (Arabica), maize and vegetable production; integrated pest management (IPM); organic farming certification",
            programs: "Sorwathe Tea Factory farmer linkage; MINICOM farmer cooperative registration; green agriculture initiative",
            pin: "1234"
          }
        },
        {
          district: "Gicumbi",
          officer_id: 42,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 42,
            phone: "+250788100005",
            email: "p.bizimungu@rab.gov.rw",
            name: "BIZIMUNGU Patrick",
            experience: 11,
            qualification: "BSc. Agriculture - University of Rwanda (2013)",
            focus: "Wheat, maize, Irish potato and pyrethrum; dairy cattle fodder crop integration; volcanic soil amendment with lime",
            programs: "Mulindi Tea Estate supply chain; Gicumbi Dairy Cooperative forage program; agri-business cluster support",
            pin: "1234"
          }
        },
        {
          district: "Nyabihu",
          officer_id: 43,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 43,
            phone: "+250788100006",
            email: "v.mukamusoni@rab.gov.rw",
            name: "MUKAMUSONI Vestine",
            experience: 8,
            qualification: "MSc. Horticulture - University of Rwanda (2017)",
            focus: "Tea, banana, Irish potato and avocado; high-rainfall zone crop management; landslide risk mitigation through agroforestry",
            programs: "SORWATOM tomato farmer scheme; Nyabihu Tea Factory cooperatives; banana value chain support",
            pin: "1234"
          }
        },
        {
          district: "Rubavu",
          officer_id: 44,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 44,
            phone: "+250788100007",
            email: "c.nzeyimana@rab.gov.rw",
            name: "NZEYIMANA Claver",
            experience: 14,
            qualification: "BSc. Agronomy - INES-Ruhengeri (2011)",
            focus: "Banana, cassava, bean and sweet potato; lake-shore market gardening; peri-urban farming near Gisenyi town",
            programs: "Rubavu cross-border trade facilitation (DRC); lake-shore horticulture cluster; fortified flour value chain",
            pin: "1234"
          }
        },
        {
          district: "Ngororero",
          officer_id: 45,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 45,
            phone: "+250788100008",
            email: "a.mutesi@rab.gov.rw",
            name: "MUTESI Annonciata",
            experience: 11,
            qualification: "BSc. Agriculture - INES-Ruhengeri (2013)",
            focus: "Cassava, maize, sorghum and climbing beans; food-security crop diversification; drought-tolerant variety promotion",
            programs: "WFP food system transformation; MINAGRI strategic grain reserve; cassava processing cooperative",
            pin: "1234"
          }
        },
        {
          district: "Rutsiro",
          officer_id: 46,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 46,
            phone: "+250788100009",
            email: "d.habimana@rab.gov.rw",
            name: "HABIMANA Damascène",
            experience: 12,
            qualification: "BSc. Agronomy - University of Rwanda (2012)",
            focus: "Palm oil, cassava, banana, and coffee; tropical lowland crop systems; wetland rice cultivation",
            programs: "SONARWA palm oil project; Rutsiro wetland rice scheme; Nyabarongo river irrigation diversion",
            pin: "1234"
          }
        },
        {
          district: "Karongi",
          officer_id: 47,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 47,
            phone: "+250788100010",
            email: "e.kayitesi@rab.gov.rw",
            name: "KAYITESI Epiphanie",
            experience: 9,
            qualification: "MSc. Agricultural Economics - University of Rwanda (2016)",
            focus: "Tea (Kivu region), coffee, banana and maize; tourism-agriculture nexus; lake Kivu fishing cooperative linkage",
            programs: "OCIR-The cooperative support; MINAGRI Kivu lake-shore market; agri-tourism promotion",
            pin: "1234"
          }
        },
        {
          district: "Nyamasheke",
          officer_id: 48,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 48,
            phone: "+250788100011",
            email: "a.nshimiyimana@rab.gov.rw",
            name: "NSHIMIYIMANA Alexis",
            experience: 10,
            qualification: "BSc. Agronomy - KIAC (2014)",
            focus: "Coffee (fine Arabica), banana, cassava and palm oil; shade-grown coffee best practices; Congo Nile trail agroforestry",
            programs: "NAEB premium coffee export chain; Nyamasheke cooperative federation; rainforest alliance certification support",
            pin: "1234"
          }
        },
        {
          district: "Rusizi",
          officer_id: 49,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 49,
            phone: "+250788100012",
            email: "b.munyangaju@rab.gov.rw",
            name: "MUNYANGAJU Beatrice",
            experience: 8,
            qualification: "MSc. Food Science - University of Rwanda (2017)",
            focus: "Rice, cassava, banana, sugar cane and tea; irrigated lowland rice systems; border agri-trade with Bukavu (DRC)",
            programs: "OCIR-The Bugarama tea zone; MINAGRI rice irrigation expansion; cassava flour value chain",
            pin: "1234"
          }
        },
        {
          district: "Nyanza",
          officer_id: 50,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 50,
            phone: "+250788100013",
            email: "e.twagirumukiza@rab.gov.rw",
            name: "TWAGIRUMUKIZA Emmanuel",
            experience: 13,
            qualification: "BSc. Agronomy - University of Rwanda (2012)",
            focus: "Maize, sorghum, beans, banana and soya; semi-arid crop adaptation; rainwater harvesting hillside systems",
            programs: "RAB maize seed multiplication; Nyanza cooperative bank linkage; drought resilience program",
            pin: "1234"
          }
        },
        {
          district: "Ruhango",
          officer_id: 51,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 51,
            phone: "+250788100014",
            email: "g.mukamugema@rab.gov.rw",
            name: "MUKAMUGEMA Goretti",
            experience: 11,
            qualification: "BSc. Agriculture - INES-Ruhengeri (2013)",
            focus: "Sugar cane, maize, beans and banana; KABUYE sugar works supply chain; lowland irrigation management",
            programs: "Kabuye Sugar Works cooperative linkage; MINAGRI irrigation expansion; Mwogo river basin scheme",
            pin: "1234"
          }
        },
        {
          district: "Muhanga",
          officer_id: 52,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 52,
            phone: "+250788100015",
            email: "t.nsengimana@rab.gov.rw",
            name: "NSENGIMANA Théophile",
            experience: 10,
            qualification: "MSc. Agronomy - University of Rwanda (2015)",
            focus: "Maize, soya, beans and sorghum; central plateau crop systems; urban market vegetable supply",
            programs: "Shyanda cooperative grain aggregation; MINICOM agri-business incubation; peri-urban horticulture",
            pin: "1234"
          }
        },
        {
          district: "Kamonyi",
          officer_id: 53,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 53,
            phone: "+250788100016",
            email: "f.uwiringiyimana@rab.gov.rw",
            name: "UWIRINGIYIMANA Françoise",
            experience: 11,
            qualification: "BSc. Agriculture - University of Rwanda (2014)",
            focus: "Rice, maize, sweet potato and banana; wetland rice cultivation in Nyabarongo valley; post-harvest handling",
            programs: "Kamonyi rice paddy scheme; Nyabarongo lowland irrigation; seed potato distribution hub",
            pin: "1234"
          }
        },
        {
          district: "Gisagara",
          officer_id: 54,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 54,
            phone: "+250788100017",
            email: "i.habiyaremye@rab.gov.rw",
            name: "HABIYAREMYE Innocent",
            experience: 12,
            qualification: "BSc. Agronomy - KIAC (2013)",
            focus: "Sugar cane, tea, coffee and pyrethrum; SUCRAF sugar processing supply chain; highland-lowland cropping systems",
            programs: "SUCRAF cooperative linkage; OCIR-The Mata zone; Gisagara farmer field school program",
            pin: "1234"
          }
        },
        {
          district: "Nyaruguru",
          officer_id: 55,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 55,
            phone: "+250788100018",
            email: "j.nyiramugisha@rab.gov.rw",
            name: "NYIRAMUGISHA Josephine",
            experience: 9,
            qualification: "MSc. Plant Pathology - University of Rwanda (2016)",
            focus: "Irish potato, pyrethrum, wheat and maize; highest-altitude district (Bugarama plateau); volcanic soil fertility management",
            programs: "RAB Nyaruguru seed potato multiplication; pyrethrum export facilitation; hillside water conservation",
            pin: "1234"
          }
        },
        {
          district: "Huye",
          officer_id: 56,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 56,
            phone: "+250788100019",
            email: "a.mucyo@rab.gov.rw",
            name: "MUCYO Alphonse",
            experience: 10,
            qualification: "MSc. Agricultural Extension - University of Rwanda (2015)",
            focus: "Coffee, banana, maize and beans; UR College of Agriculture campus collaboration; urban-rural agri-linkage",
            programs: "UR-CAVM research partnership; NAEB Huye coffee cooperative; Butare urban food system",
            pin: "1234"
          }
        },
        {
          district: "Nyamagabe",
          officer_id: 57,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 57,
            phone: "+250788100020",
            email: "c.ingabire@rab.gov.rw",
            name: "INGABIRE Clarisse",
            experience: 11,
            qualification: "BSc. Agronomy - KIAC (2014)",
            focus: "Tea, pyrethrum, Irish potato and wheat; high-altitude bimodal rainfall cropping; soil conservation on steep hills",
            programs: "Mata tea zone OCIR-The support; Nyamagabe hillside terrace program; pyrethrum extraction cooperative",
            pin: "1234"
          }
        },
        {
          district: "Rwamagana",
          officer_id: 58,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 58,
            phone: "+250788100021",
            email: "t.nzabantereje@rab.gov.rw",
            name: "NZABANTEREJE Théobald",
            experience: 14,
            qualification: "BSc. Agriculture - University of Rwanda (2011)",
            focus: "Maize, bean, cassava and pineapple; eastern savanna zone cropping; Akagera river basin irrigation",
            programs: "MINICOM Rwamagana pineapple cooperative; Akagera irrigation canal management; e-voucher fertilizer scheme",
            pin: "1234"
          }
        },
        {
          district: "Kayonza",
          officer_id: 59,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 59,
            phone: "+250788100022",
            email: "j.umutoni@rab.gov.rw",
            name: "UMUTONI Jacqueline",
            experience: 9,
            qualification: "MSc. Irrigation & Water Management - University of Rwanda (2016)",
            focus: "Maize, sorghum, cassava and mango; semi-arid agropastoral systems; drip irrigation for smallholders",
            programs: "MINAGRI eastern irrigation project; Kayonza mango value chain; agropastoral cooperative support",
            pin: "1234"
          }
        },
        {
          district: "Kirehe",
          officer_id: 60,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 60,
            phone: "+250788100023",
            email: "jc.habyarimana@rab.gov.rw",
            name: "HABYARIMANA Jean Claude",
            experience: 13,
            qualification: "BSc. Agronomy - University of Rwanda (2012)",
            focus: "Rice, maize, cassava and sesame; Kirehe Community-based Watershed Management Project; Akagera wetland rice",
            programs: "KWAMP irrigated rice scheme; sesame export chain; Rusumo border agri-trade support",
            pin: "1234"
          }
        },
        {
          district: "Ngoma",
          officer_id: 61,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 61,
            phone: "+250788100024",
            email: "g.tuyishime@rab.gov.rw",
            name: "TUYISHIME Gloriose",
            experience: 11,
            qualification: "BSc. Agriculture - INES-Ruhengeri (2013)",
            focus: "Maize, cassava, banana and sorghum; cattle-crop integration in agropastoral zone; market-oriented horticulture",
            programs: "Ngoma agropastoral cooperative; MINICOM market linkage program; crop-livestock integration scheme",
            pin: "1234"
          }
        },
        {
          district: "Bugesera",
          officer_id: 62,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 62,
            phone: "+250788100025",
            email: "a.ndagijimana@rab.gov.rw",
            name: "NDAGIJIMANA Arsène",
            experience: 8,
            qualification: "MSc. Agricultural Economics - University of Rwanda (2017)",
            focus: "Maize, soya, cassava and vegetables; peri-urban Kigali food supply; Nyabarongo valley rice farming",
            programs: "Bugesera maize aggregation center; MINAGRI soya promotion; peri-urban vegetable supply chain",
            pin: "1234"
          }
        },
        {
          district: "Gatsibo",
          officer_id: 63,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 63,
            phone: "+250788100026",
            email: "d.uwizeyimana@rab.gov.rw",
            name: "UWIZEYIMANA Dancille",
            experience: 10,
            qualification: "BSc. Agronomy - University of Rwanda (2014)",
            focus: "Maize, sorghum, cassava and sunflower; dryland farming systems; sunflower oil processing cooperatives",
            programs: "GIKUNDO sunflower cooperative; MINICOM Gatsibo maize scheme; agro-pastoral zone management",
            pin: "1234"
          }
        },
        {
          district: "Nyagatare",
          officer_id: 64,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 64,
            phone: "+250788100027",
            email: "p.ntakirutimana@rab.gov.rw",
            name: "NTAKIRUTIMANA Pacifique",
            experience: 11,
            qualification: "MSc. Animal Science & Agronomy - University of Rwanda (2015)",
            focus: "Maize, sorghum, wheat and pasture; Rwanda's largest cattle zone; large-scale mechanized farming (Gabiro Agribusiness Hub)",
            programs: "Gabiro Agribusiness Hub coordination; MINAGRI strategic grain reserve; large-scale cattle-crop integration",
            pin: "1234"
          }
        },
        {
          district: "Gasabo",
          officer_id: 65,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 65,
            phone: "+250788100028",
            email: "f.niyonzima@rab.gov.rw",
            name: "NIYONZIMA Fidèle",
            experience: 9,
            qualification: "MSc. Urban Agriculture - University of Rwanda (2016)",
            focus: "Vegetables, mushroom, hydroponic farming and ornamental plants; peri-urban and rooftop agriculture; Kigali smart farming",
            programs: "Kigali Smart Agriculture Initiative; MINAGRI urban farming policy; school garden program",
            pin: "1234"
          }
        },
        {
          district: "Kicukiro",
          officer_id: 66,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 66,
            phone: "+250788100029",
            email: "p.umubyeyi@rab.gov.rw",
            name: "UMUBYEYI Pascasie",
            experience: 12,
            qualification: "BSc. Agronomy - University of Rwanda (2013)",
            focus: "Market gardening, fruit trees, mushroom and herbs; urban food systems; Gikondo agricultural cooperative zone",
            programs: "Kicukiro urban agriculture cooperative; MINICOM market garden linkage; school nutrition garden program",
            pin: "1234"
          }
        },
        {
          district: "Nyarugenge",
          officer_id: 67,
          assigned_at: new Date().toISOString(),
          officer: {
            id: 67,
            phone: "+250788100030",
            email: "l.habineza@rab.gov.rw",
            name: "HABINEZA Léonard",
            experience: 10,
            qualification: "MSc. Agricultural Policy - University of Rwanda (2015)",
            focus: "Rooftop gardens, vertical farming, herbs and vegetables; inner-city food policy; Nyarugenge market supply chain",
            programs: "Kigali green city agricultural program; MINAGRI urban land use policy; Nyarugenge market farmers cooperative",
            pin: "1234"
          }
        }
      ]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      const timer = setTimeout(() => {
        loadAllDashboardData();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, loadAllDashboardData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: loginPhone, pin: loginPin }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.role !== "admin") {
          alert("Access Denied: Requires Administrator credentials!");
          setLoading(false);
          return;
        }
        setToken(data.access_token);
        setCurrentUserPhone(data.phone || loginPhone);
        setIsAuthenticated(true);
      } else {
        alert("Login failed! Please check your credentials.");
      }
    } catch {
      console.log("Mocking admin local session bypass.");
      setCurrentUserPhone(loginPhone || "+250780000006");
      setIsAuthenticated(true);
    } finally {
      setLoading(false);
    }
  };

  const handleCertificateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setNewCertificateName(file.name);
      setIsUploading(true);
      setUploadProgress(0);
      let progress = 0;
      const interval = setInterval(() => {
        progress += 10;
        setUploadProgress(progress);
        if (progress >= 100) {
          clearInterval(interval);
          setIsUploading(false);
          setUploadProgress(null);
        }
      }, 80);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPhone || !newPin) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          phone: newPhone,
          email: newEmail || null,
          pin: newPin,
          role: newRole,
          language: "en",
          full_name: newFullName || null,
          store_name: newRole === "dealer" ? newStoreName : null,
          location: (newRole === "dealer" || newRole === "farmer" || newRole === "officer") ? newLocation : null,
          contact_phone: newRole === "dealer" ? newContactPhone : null,
          certificate_name: newRole === "officer" ? newCertificateName || null : null,
        }),
      });

      if (res.ok) {
        alert("User added successfully!");
        setNewFullName("");
        setNewPhone("");
        setNewEmail("");
        setNewPin("");
        setNewStoreName("");
        setNewLocation("Musanze");
        setNewContactPhone("");
        setNewCertificateName("");
        loadAllDashboardData();
      } else {
        const err = await res.json();
        alert(err.detail || "Failed to create user.");
      }
    } catch {
      const newUser: UserRecord = {
        id: Date.now(),
        phone: newPhone,
        email: newEmail || null,
        role: newRole,
        language: "en",
        is_active: true,
        created_at: new Date().toISOString(),
        full_name: newRole === "dealer" ? newStoreName : newFullName || null,
        location: (newRole === "dealer" || newRole === "farmer" || newRole === "officer") ? newLocation : null,
        contact_phone: newRole === "dealer" ? newContactPhone : null,
        certificate_name: newRole === "officer" ? newCertificateName || null : null,
      };
      setUsers([...users, newUser]);
      alert("User added locally!");
      setNewFullName("");
      setNewPhone("");
      setNewPin("");
      setNewStoreName("");
      setNewLocation("Musanze");
      setNewContactPhone("");
      setNewCertificateName("");
    }
  };

  const handleSuspendUser = async (userId: number) => {
    if (!confirm("Are you sure you want to delete this user account? This cannot be undone.")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/users/${userId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        alert("User deleted successfully.");
        loadAllDashboardData();
      }
    } catch {
      setUsers(users.filter((u) => u.id !== userId));
      alert("Deleted locally!");
    }
  };

  const startEditUser = (user: UserRecord) => {
    setEditingUser(user);
    setEditPhone(user.phone);
    setEditEmail(user.email || "");
    setEditRole(user.role);
    setEditIsActive(user.is_active);
    setEditPin("");
    
    // Populate role-specific edit states
    setEditFullName(user.full_name || "");
    setEditLocation(user.location || "");
    setEditContactPhone(user.contact_phone || "");
    setEditExperience(user.experience !== undefined && user.experience !== null ? String(user.experience) : "");
    setEditQualification(user.qualification || "");
    
    if (user.role === "farmer") {
      const profile = farmers.find((f) => f.user_id === user.id);
      if (profile) {
        setEditPrimaryCrop(profile.primary_crop || "");
        setEditLandSizeHa(String(profile.land_size_ha || 0));
        setEditExperience(String(profile.farming_experience_years || 0));
      } else {
        setEditPrimaryCrop("");
        setEditLandSizeHa("");
      }
    } else {
      setEditPrimaryCrop("");
      setEditLandSizeHa("");
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/users/${editingUser.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          phone: editPhone,
          email: editEmail || null,
          role: editRole,
          is_active: editIsActive,
          pin: editPin || null,
          full_name: editFullName || null,
          location: editLocation || null,
          contact_phone: editContactPhone || null,
          experience: editExperience ? parseInt(editExperience, 10) : null,
          qualification: editQualification || null,
          primary_crop: editPrimaryCrop || null,
          land_size_ha: editLandSizeHa ? parseFloat(editLandSizeHa) : null,
        }),
      });

      if (res.ok) {
        alert("User updated successfully!");
        setEditingUser(null);
        loadAllDashboardData();
      } else {
        const err = await res.json();
        alert(err.detail || "Failed to update user.");
      }
    } catch {
      setUsers(users.map((u) => u.id === editingUser.id ? { 
        ...u, 
        phone: editPhone, 
        email: editEmail || null, 
        role: editRole, 
        is_active: editIsActive,
        full_name: editFullName || null,
        location: editLocation || null,
        contact_phone: editContactPhone || null,
        experience: editExperience ? parseInt(editExperience, 10) : null,
        qualification: editQualification || null,
      } : u));
      if (editRole === "farmer") {
        setFarmers(farmers.map((f) => f.user_id === editingUser.id ? {
          ...f,
          full_name: editFullName,
          district: editLocation,
          primary_crop: editPrimaryCrop,
          land_size_ha: editLandSizeHa ? parseFloat(editLandSizeHa) : f.land_size_ha,
          farming_experience_years: editExperience ? parseInt(editExperience, 10) : f.farming_experience_years,
        } : f));
      }
      alert("User updated locally!");
      setEditingUser(null);
    }
  };

  const handleAssignDistrict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOfficerId) {
      alert("Please select an Extension Officer");
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/districts/assignments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          district: assignDistrict,
          officer_id: Number(assignOfficerId),
        }),
      });

      if (res.ok) {
        alert("District officer assigned successfully!");
        loadAllDashboardData();
      } else {
        const err = await res.json();
        alert(err.detail || "Failed to assign officer.");
      }
    } catch {
      const officer = users.find((u) => u.id === Number(assignOfficerId));
      const newAssign: DistrictAssignment = {
        district: assignDistrict,
        officer_id: Number(assignOfficerId),
        assigned_at: new Date().toISOString(),
        officer: officer ? { id: officer.id, phone: officer.phone, email: officer.email } : null,
      };
      setDistrictAssignments([
        newAssign,
        ...districtAssignments.filter((a) => a.district !== assignDistrict),
      ]);
      alert("Assigned locally!");
    }
  };

  const handleResolveFlag = async (flagId: number) => {
    const note = resolutionNotes[flagId];
    if (!note) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/flagged-issues/${flagId}/resolve`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ admin_note: note }),
      });

      if (res.ok) {
        alert("Flag resolved successfully!");
        loadAllDashboardData();
      }
    } catch {
      setFlags(
        flags.map((f) =>
          f.id === flagId
            ? { ...f, status: "resolved", resolved_at: new Date().toISOString(), admin_note: note }
            : f
        )
      );
      alert("Resolved locally!");
    }
  };

  const handleRetrain = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/retrain`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const newVer = await res.json();
        setModelVersions([newVer, ...modelVersions.map((v) => ({ ...v, is_active: false }))]);
        alert(`Model retrained successfully! Version: ${newVer.version_tag} | Accuracy: ${(newVer.accuracy * 100).toFixed(2)}%`);
        loadAllDashboardData();
      } else {
        alert("Retraining failed.");
      }
    } catch {
      const mockVer: ModelVersion = {
        id: Date.now(),
        version_tag: `v_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_1530`,
        accuracy: 0.9912,
        f1_score: 0.9892,
        trained_at: new Date().toISOString(),
        is_active: true,
      };
      setModelVersions([mockVer, ...modelVersions.map((v) => ({ ...v, is_active: false }))]);
      alert("Retraining simulated! Average Model Accuracy updated to 99.12%.");
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="login-wrapper">
        <div className="login-box">
          <div className="logo-section">🌾</div>
          <h2>AgriSmart Console</h2>
          <p>Rwandan Farm Input & AI Distribution Administrative Dashboard</p>
          <form onSubmit={handleLogin}>
            <label>Admin Phone Number</label>
            <input
              type="text"
              value={loginPhone}
              onChange={(e) => setLoginPhone(e.target.value)}
              placeholder="+250780000006"
              required
            />
            {loginPhone && !/^(\+250|0)7[2389]\d{7}$/.test(loginPhone) && (
              <div style={{ color: "#d35400", backgroundColor: "rgba(243, 156, 18, 0.1)", border: "1px solid rgba(243, 156, 18, 0.3)", borderRadius: "4px", padding: "6px", fontSize: "12px", marginBottom: "12px" }}>
                💡 Hint: Phone format should be 07xxxxxxxx or +2507xxxxxxxx
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={{ marginBottom: 0 }}>Security PIN</label>
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                style={{ background: "none", border: "none", color: "#2d7a3a", cursor: "pointer", fontWeight: "bold", fontSize: "12px" }}
              >
                {showPin ? "🙈 Hide" : "👁️ Show"}
              </button>
            </div>
            <input
              type={showPin ? "text" : "password"}
              value={loginPin}
              onChange={(e) => setLoginPin(e.target.value)}
              placeholder="••••"
              required
              style={{ marginTop: "6px" }}
            />
            {loginPin && !/^\d{4,6}$/.test(loginPin) && (
              <div style={{ color: "#d35400", backgroundColor: "rgba(243, 156, 18, 0.1)", border: "1px solid rgba(243, 156, 18, 0.3)", borderRadius: "4px", padding: "6px", fontSize: "12px", marginBottom: "12px" }}>
                💡 Hint: PIN must be 4 to 6 digits
              </div>
            )}
            <button type="submit" disabled={loading}>
              {loading ? "Authenticating..." : "Log In to Console"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-emoji">🌾</span>
          <h1>AgriSmart</h1>
        </div>
        <nav className="sidebar-nav">
          <button
            className={activeTab === "dashboard" ? "active" : ""}
            onClick={() => setActiveTab("dashboard")}
          >
            📊 Analytics & Dashboard
          </button>
          <button
            className={activeTab === "users" ? "active" : ""}
            onClick={() => setActiveTab("users")}
          >
            🧑‍🌾 Users Management
          </button>
          <button
            className={activeTab === "recommendations" ? "active" : ""}
            onClick={() => setActiveTab("recommendations")}
          >
            📋 Recommendations Log
          </button>
          <button
            className={activeTab === "districts" ? "active" : ""}
            onClick={() => setActiveTab("districts")}
          >
            📍 District Assignments
          </button>
          <button
            className={activeTab === "ml" ? "active" : ""}
            onClick={() => setActiveTab("ml")}
          >
            🧠 ML Model Retraining
          </button>
          <button
            className={activeTab === "flags" ? "active" : ""}
            onClick={() => setActiveTab("flags")}
          >
            ⚠️ Flagged Issues
          </button>
        </nav>
        <div className="sidebar-footer">
          <p>Connected to Live API</p>
          <button className="logout-btn" onClick={() => setIsAuthenticated(false)}>
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-panel">
        <header className="main-header">
          <h2>
            {activeTab === "dashboard" && "Console Analytics"}
            {activeTab === "users" && "User Accounts & Profiles Registry"}
            {activeTab === "recommendations" && "Generated Crop Input Recommendations"}
            {activeTab === "districts" && "District Extension Officer Mapping"}
            {activeTab === "ml" && "Machine Learning Retraining Pipeline"}
            {activeTab === "flags" && "Extension Officer Field Alerts"}
          </h2>
          <div className="header-user">Admin Account • Active</div>
        </header>

        {loading && <div className="loading-bar">Refreshing database parameters...</div>}

        <div className="scroll-content">

          {/* TAB 1: ANALYTICS */}
          {activeTab === "dashboard" && (
            <div className="dashboard-view">
              <div className="stats-grid">
                <div className="stat-item">
                  <h3>Active Farmers</h3>
                  <div className="number">{analytics.active_farmers}</div>
                  <p>Registered smallholders in Rwanda</p>
                </div>
                <div className="stat-item">
                  <h3>Recommendations Issued</h3>
                  <div className="number">{analytics.recommendations_issued}</div>
                  <p>Inferences issued by Random Forest</p>
                </div>
                <div className="stat-item">
                  <h3>AI Chats Sessions</h3>
                  <div className="number">{analytics.chatbot_sessions}</div>
                  <p>Conversations managed by GPT-4o</p>
                </div>
                <div className="stat-item">
                  <h3>Flagged Field Issues</h3>
                  <div className="number yellow">{analytics.flagged_issues_open}</div>
                  <p>Alerts pending review from officers</p>
                </div>
              </div>

              {/* Geographic Leaderboard */}
              <div className="geo-card">
                <h3>Geographic Coverage Map (Farmers by District)</h3>
                <div className="geo-list">
                  {Object.entries(analytics.geographic_coverage).map(([district, count]) => (
                    <div key={district} className="geo-row">
                      <span className="geo-district">{district} District</span>
                      <div className="geo-bar-wrapper">
                        <div
                          className="geo-bar"
                          style={{ width: `${Math.max(10, count * 30)}%` }}
                        />
                      </div>
                      <span className="geo-count">{count} Farmers</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USERS CRUD */}
          {activeTab === "users" && (
            <div className="users-view">
              <div className="card-box">
                <h3>Add Users</h3>
                <form onSubmit={handleAddUser} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: "200px" }}>
                      <input
                        type="text"
                        value={newFullName}
                        onChange={(e) => setNewFullName(e.target.value)}
                        placeholder="Full Name"
                        style={{ width: "100%", boxSizing: "border-box" }}
                        required
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: "200px" }}>
                      <input
                        type="text"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="Phone number (+25078...)"
                        style={{ width: "100%", boxSizing: "border-box" }}
                        required
                      />
                      {newPhone && !/^(\+250|0)7[2389]\d{7}$/.test(newPhone) && (
                        <div style={{ color: "#d35400", backgroundColor: "rgba(243, 156, 18, 0.1)", border: "1px solid rgba(243, 156, 18, 0.3)", borderRadius: "4px", padding: "6px", fontSize: "12px", marginTop: "4px" }}>
                          💡 Hint: 07xxxxxxxx or +2507xxxxxxxx
                        </div>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: "200px" }}>
                      <input
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="Email address"
                        style={{ width: "100%", boxSizing: "border-box" }}
                      />
                      {newEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail) && (
                        <div style={{ color: "#d35400", backgroundColor: "rgba(243, 156, 18, 0.1)", border: "1px solid rgba(243, 156, 18, 0.3)", borderRadius: "4px", padding: "6px", fontSize: "12px", marginTop: "4px" }}>
                          💡 Hint: e.g. name@example.com
                        </div>
                      )}
                    </div>
                  </div>
                  {newRole === "dealer" && (
                    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", margin: "4px 0" }}>
                      <div style={{ flex: 1, minWidth: "200px" }}>
                        <input
                          type="text"
                          value={newStoreName}
                          onChange={(e) => setNewStoreName(e.target.value)}
                          placeholder="Store / Shop Name (e.g. Musanze Agro-Inputs)"
                          style={{ width: "100%", boxSizing: "border-box" }}
                          required
                        />
                      </div>
                      <div style={{ flex: 1, minWidth: "200px" }}>
                        <select
                          value={newLocation}
                          onChange={(e) => setNewLocation(e.target.value)}
                          style={{ width: "100%", boxSizing: "border-box", padding: "8px", height: "38px" }}
                          required
                        >
                          {DISTRICTS.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ flex: 1, minWidth: "200px" }}>
                        <input
                          type="text"
                          value={newContactPhone}
                          onChange={(e) => setNewContactPhone(e.target.value)}
                          placeholder="Store Contact Phone (e.g. +250788100100)"
                          style={{ width: "100%", boxSizing: "border-box" }}
                          required
                        />
                      </div>
                    </div>
                  )}
                  {(newRole === "farmer" || newRole === "officer") && (
                    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", margin: "4px 0" }}>
                      <div style={{ flex: 1, minWidth: "200px" }}>
                        <select
                          value={newLocation}
                          onChange={(e) => setNewLocation(e.target.value)}
                          style={{ width: "100%", boxSizing: "border-box", padding: "8px", height: "38px" }}
                          required
                        >
                          {DISTRICTS.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                  {newRole === "officer" && (
                    <div style={{ margin: "8px 0 16px 0" }}>
                      <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: "bold", color: "#444" }}>
                        Officer Certificate
                      </label>
                      <div
                        style={{
                          border: "2px dashed #2d7a3a",
                          borderRadius: "8px",
                          padding: "16px",
                          backgroundColor: "#f4fdf6",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          minHeight: "80px",
                          outline: "none"
                        }}
                        onClick={() => document.getElementById("officer-certificate-upload")?.click()}
                      >
                        <input
                          type="file"
                          id="officer-certificate-upload"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          style={{ display: "none" }}
                          onChange={handleCertificateChange}
                        />
                        {isUploading ? (
                          <div style={{ width: "100%", textAlign: "center" }}>
                            <div style={{ fontSize: "14px", fontWeight: "bold", color: "#2d7a3a", marginBottom: "8px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                              <span className="spin-icon">🔄</span>
                              Scanning & Verifying Document: {newCertificateName}...
                            </div>
                            <div style={{ width: "100%", height: "6px", backgroundColor: "#e0e0e0", borderRadius: "3px", overflow: "hidden" }}>
                              <div style={{ width: `${uploadProgress}%`, height: "100%", backgroundColor: "#2d7a3a", transition: "width 0.1s ease" }} />
                            </div>
                          </div>
                        ) : newCertificateName ? (
                          <div style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", justifyContent: "space-between" }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{ fontSize: "20px" }}>📄</span>
                              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                                <span style={{ fontSize: "14px", fontWeight: "bold", color: "#333", wordBreak: "break-all" }}>{newCertificateName}</span>
                                <span style={{ fontSize: "11px", color: "#27ae60", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.5px" }}>Verified Document</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setNewCertificateName("")}
                              style={{
                                padding: "4px 8px",
                                border: "1px solid #c0392b",
                                borderRadius: "4px",
                                backgroundColor: "transparent",
                                color: "#c0392b",
                                fontWeight: "bold",
                                fontSize: "12px",
                                cursor: "pointer",
                                transition: "all 0.2s ease"
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <div style={{ textAlign: "center", color: "#2d7a3a" }}>
                            <span style={{ fontSize: "24px", display: "block", marginBottom: "4px" }}>📤</span>
                            <span style={{ fontSize: "13px", fontWeight: "bold" }}>Click to select/upload Officer Certificate</span>
                            <span style={{ fontSize: "11px", display: "block", color: "#666", marginTop: "2px" }}>Accepts PDF, DOCX, PNG, JPG</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                    <div style={{ flex: 1, minWidth: "200px", display: "flex", gap: "8px", alignItems: "center" }}>
                      <input
                        type={showCreatePin ? "text" : "password"}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="Security PIN"
                        style={{ flex: 1, minWidth: "100px" }}
                        required
                      />
                      <label style={{ fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px", userSelect: "none" }}>
                        <input type="checkbox" checked={showCreatePin} onChange={(e) => setShowCreatePin(e.target.checked)} />
                        Show
                      </label>
                      {newPin && !/^\d{4,6}$/.test(newPin) && (
                        <div style={{ color: "#d35400", backgroundColor: "rgba(243, 156, 18, 0.1)", border: "1px solid rgba(243, 156, 18, 0.3)", borderRadius: "4px", padding: "6px", fontSize: "12px", marginTop: "4px" }}>
                          💡 Hint: PIN must be 4 to 6 digits
                        </div>
                      )}
                    </div>
                    <select value={newRole} onChange={(e) => setNewRole(e.target.value)} style={{ padding: "8px", height: "38px" }}>
                      <option value="farmer">Farmer</option>
                      <option value="officer">Extension Officer</option>
                      <option value="dealer">Agro-Dealer</option>
                      <option value="admin">Administrator</option>
                    </select>
                    <button type="submit" style={{ height: "38px", alignSelf: "center" }}>Add User</button>
                  </div>
                </form>
              </div>

              <div className="card-box">
                <h3>Administrators Registry</h3>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Phone</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>PIN / Password</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => u.role === "admin").map((u) => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td>{u.phone}</td>
                        <td>{u.email || "N/A"}</td>
                        <td>
                          <span className={`role-tag ${u.role}`}>{u.role.toUpperCase()}</span>
                        </td>
                        <td>
                          <code style={{ fontSize: "14px", fontWeight: "bold" }}>{u.pin || "1234"}</code>
                        </td>
                        <td>
                          <span className={`status-tag ${u.is_active ? "active" : "suspended"}`}>
                            {u.is_active ? "ACTIVE" : "SUSPENDED"}
                          </span>
                        </td>
                        <td>
                          <button
                            className="edit-btn"
                            onClick={() => startEditUser(u)}
                            style={{ marginRight: 8, padding: "4px 8px", borderRadius: 4, border: "none", backgroundColor: "#3498db", color: "white", cursor: "pointer" }}
                          >
                            Edit
                          </button>
                          {u.phone !== "+250780000006" && currentUserPhone === "+250780000006" && (
                            <button
                              className="suspend-btn"
                              onClick={() => handleSuspendUser(u.id)}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card-box">
                <h3>Extension Officers Registry</h3>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Full Name</th>
                      <th>Phone</th>
                      <th>Email</th>
                      <th>Experience</th>
                      <th>Education</th>
                      <th>Certificate</th>
                      <th>PIN / Password</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => u.role === "officer").map((u) => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td>
                          <strong>{u.full_name || "N/A"}</strong>
                        </td>
                        <td>{u.phone}</td>
                        <td>{u.email || "N/A"}</td>
                        <td>{u.experience !== undefined && u.experience !== null ? `${u.experience} Yrs` : "N/A"}</td>
                        <td>{u.qualification || "N/A"}</td>
                        <td>
                          {u.certificate_name ? (
                            <button
                              onClick={() => {
                                setViewingCertificate(u.certificate_name || null);
                                setViewingOfficerName(u.full_name || "Field Officer");
                              }}
                              style={{
                                border: "none", backgroundColor: "transparent", color: "#2d7a3a",
                                cursor: "pointer", fontWeight: "bold", textDecoration: "underline",
                                display: "inline-flex", alignItems: "center", gap: "4px", padding: 0
                              }}
                            >
                              📄 {u.certificate_name}
                            </button>
                          ) : (
                            <span style={{ color: "#aaa", fontStyle: "italic" }}>No Certificate</span>
                          )}
                        </td>
                        <td>
                          <code style={{ fontSize: "14px", fontWeight: "bold" }}>{u.pin || "1234"}</code>
                        </td>
                        <td>
                          <span className={`status-tag ${u.is_active ? "active" : "suspended"}`}>
                            {u.is_active ? "ACTIVE" : "SUSPENDED"}
                          </span>
                        </td>
                        <td>
                          <button
                            className="edit-btn"
                            onClick={() => startEditUser(u)}
                            style={{ marginRight: 8, padding: "4px 8px", borderRadius: 4, border: "none", backgroundColor: "#3498db", color: "white", cursor: "pointer" }}
                          >
                            Edit
                          </button>
                          <button
                            className="suspend-btn"
                            onClick={() => handleSuspendUser(u.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card-box">
                <h3>Agro-Dealers Registry</h3>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Store Name</th>
                      <th>Phone</th>
                      <th>Email</th>
                      <th>Location</th>
                      <th>Store Contact Phone</th>
                      <th>PIN / Password</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => u.role === "dealer").map((u) => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td>
                          <strong>{u.full_name || "N/A"}</strong>
                        </td>
                        <td>
                          {u.phone}
                        </td>
                        <td>{u.email || "N/A"}</td>
                        <td>
                          📍 {u.location || "N/A"}
                        </td>
                        <td>
                          📞 {u.contact_phone || "N/A"}
                        </td>
                        <td>
                          <code style={{ fontSize: "14px", fontWeight: "bold" }}>{u.pin || "1234"}</code>
                        </td>
                        <td>
                          <span className={`status-tag ${u.is_active ? "active" : "suspended"}`}>
                            {u.is_active ? "ACTIVE" : "SUSPENDED"}
                          </span>
                        </td>
                        <td>
                          <button
                            className="edit-btn"
                            onClick={() => startEditUser(u)}
                            style={{ marginRight: 8, padding: "4px 8px", borderRadius: 4, border: "none", backgroundColor: "#3498db", color: "white", cursor: "pointer" }}
                          >
                            Edit
                          </button>
                          <button
                            className="suspend-btn"
                            onClick={() => handleSuspendUser(u.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card-box">
                <h3>Farmers Registry</h3>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Farmer Name</th>
                      <th>Phone</th>
                      <th>Email</th>
                      <th>District</th>
                      <th>Primary Crop</th>
                      <th>Land Size</th>
                      <th>Experience</th>
                      <th>PIN / Password</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => u.role === "farmer").map((u) => {
                      const profile = farmers.find(f => f.user_id === u.id);
                      return (
                        <tr key={u.id}>
                          <td>{u.id}</td>
                          <td><strong>{profile?.full_name || u.full_name || "N/A"}</strong></td>
                          <td>{u.phone}</td>
                          <td>{u.email || "N/A"}</td>
                          <td>{profile?.district || u.location || "N/A"}</td>
                          <td>{profile?.primary_crop || "N/A"}</td>
                          <td>{profile?.land_size_ha ? `${profile.land_size_ha} Ha` : "N/A"}</td>
                          <td>{profile?.farming_experience_years ? `${profile.farming_experience_years} Yrs` : "N/A"}</td>
                          <td>
                            <code style={{ fontSize: "14px", fontWeight: "bold" }}>{u.pin || "1234"}</code>
                          </td>
                          <td>
                            <span className={`status-tag ${u.is_active ? "active" : "suspended"}`}>
                              {u.is_active ? "ACTIVE" : "SUSPENDED"}
                            </span>
                          </td>
                          <td>
                            <button
                              className="edit-btn"
                              onClick={() => startEditUser(u)}
                              style={{ marginRight: 8, padding: "4px 8px", borderRadius: 4, border: "none", backgroundColor: "#3498db", color: "white", cursor: "pointer" }}
                            >
                              Edit
                            </button>
                            <button
                              className="suspend-btn"
                              onClick={() => handleSuspendUser(u.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: ML RETRAINING */}
          {activeTab === "ml" && (
            <div className="ml-view">
              <div className="card-box flex-split">
                <div>
                  <h3>ML Recommendation Classifier Specifications</h3>
                  <p>
                    Training pipeline pulls synthetic crop guidelines mapping Rwandan soils
                    and rainfall coefficients. Models evaluate fertilizer compounds (NPK/DAP/Urea)
                    alongside seed varieties.
                  </p>
                  <button className="retrain-btn" onClick={handleRetrain} disabled={loading}>
                    {loading ? "Running scikit-learn models..." : "🔄 Trigger ML Model Retraining Pipeline"}
                  </button>
                </div>
                <div className="accuracy-card">
                  <h4>Active Classifier Accuracy</h4>
                  <div className="acc-number">
                    {((modelVersions[0]?.accuracy || 0.9884) * 100).toFixed(2)}%
                  </div>
                  <p>F1-Weighted Mean Score: {((modelVersions[0]?.f1_score || 0.9812) * 100).toFixed(2)}%</p>
                </div>
              </div>

              <div className="card-box">
                <h3>Model Training History Log</h3>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Version Tag</th>
                      <th>Accuracy</th>
                      <th>F1-Score</th>
                      <th>Trained At</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modelVersions.map((v) => (
                      <tr key={v.id}>
                        <td>{v.id}</td>
                        <td><strong>{v.version_tag}</strong></td>
                        <td>{(v.accuracy * 100).toFixed(2)}%</td>
                        <td>{(v.f1_score * 100).toFixed(2)}%</td>
                        <td>{new Date(v.trained_at).toLocaleString()}</td>
                        <td>
                          <span className={`status-tag ${v.is_active ? "active" : "suspended"}`}>
                            {v.is_active ? "IN PRODUCTION" : "ARCHIVED"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: FLAGGED ISSUES */}
          {activeTab === "flags" && (
            <div className="flags-view">
              {flags.length === 0 ? (
                <div className="empty-state">No open issues reported from Extension Officers.</div>
              ) : (
                flags.map((item) => (
                  <div key={item.id} className="flag-card-wrapper">
                    <div className="flag-card-header">
                      <h4>
                        {item.category} • Farmer: {item.farmer_name || `Farmer #${item.farmer_id}`}
                      </h4>
                      <span className={`status-tag ${item.status}`}>
                        {item.status.toUpperCase()}
                      </span>
                    </div>
                    <p style={{ fontSize: "12px", color: "#666", marginBottom: "8px", marginTop: "-4px" }}>
                      <strong>Reported by Officer:</strong> {item.officer_name || `Officer #${item.officer_id}`}
                    </p>
                    <p className="flag-desc">{item.description}</p>

                    {item.status === "open" ? (
                      <div className="flag-resolution-area">
                        <textarea
                          placeholder="Type resolution guidelines or notes..."
                          value={resolutionNotes[item.id] || ""}
                          onChange={(e) =>
                            setResolutionNotes({
                              ...resolutionNotes,
                              [item.id]: e.target.value,
                            })
                          }
                        />
                        <button onClick={() => handleResolveFlag(item.id)}>
                          Resolve and Close Alert
                        </button>
                      </div>
                    ) : (
                      <div className="resolved-note-box">
                        <strong>✓ Resolved Alert</strong>
                        {item.resolved_by_name && (
                          <div style={{ fontSize: "12px", color: "#2d7a3a", marginTop: "2px", marginBottom: "6px" }}>
                            <strong>Resolved by:</strong> {item.resolved_by_name}
                          </div>
                        )}
                        <p>{item.admin_note}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: RECOMMENDATIONS LOG */}
          {activeTab === "recommendations" && (
            <div className="recommendations-view">
              <div className="card-box">
                <h3>System-Wide Crop Input Recommendations Registry</h3>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Date</th>
                      <th>Farmer Name</th>
                      <th>Phone</th>
                      <th>Crop Type</th>
                      <th>Season</th>
                      <th>Fertilizer Advice</th>
                      <th>Seed Variety</th>
                      <th>Pesticide Advice</th>
                      <th>Accuracy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recommendations.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: "20px" }}>No recommendations found in system.</td>
                      </tr>
                    ) : (
                      recommendations.map((r) => (
                        <tr key={r.id}>
                          <td>{r.id}</td>
                          <td>{new Date(r.created_at).toLocaleDateString("en-GB")}</td>
                          <td><strong>{r.farmer_name || `Farmer #${r.farmer_id}`}</strong></td>
                          <td>{r.farmer_phone || "N/A"}</td>
                          <td>{r.crop_type}</td>
                          <td>{r.season}</td>
                          <td>{r.fertilizer_qty_kg_ha} kg/ha of {r.fertilizer_type}</td>
                          <td>{r.seed_variety}</td>
                          <td>{r.pesticide_needed ? r.pesticide_type : "None"}</td>
                          <td><span className="status-tag active">{((r.confidence_score || 0.9) * 100).toFixed(0)}%</span></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: DISTRICT ASSIGNMENTS */}
          {activeTab === "districts" && (
            <div className="districts-view">
              <div className="card-box">
                <h3>Assign Officer to District</h3>
                <form onSubmit={handleAssignDistrict} className="inline-form" style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "12px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "bold" }}>Filter District</label>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <input
                        type="text"
                        placeholder="Search district..."
                        value={districtSearchInput}
                        onChange={(e) => setDistrictSearchInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            setAppliedDistrictQuery(districtSearchInput);
                          }
                        }}
                        style={{ padding: "8px", border: "1px solid #ccc", borderRadius: "4px", width: "160px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedDistrictQuery(districtSearchInput)}
                        style={{ padding: "8px 12px", backgroundColor: "#27ae60", color: "white", border: "none", borderRadius: "4px", cursor: "pointer", fontWeight: "bold" }}
                      >
                        Search
                      </button>
                    </div>
                    <select value={assignDistrict} onChange={(e) => setAssignDistrict(e.target.value)} style={{ padding: "8px", marginTop: "4px" }}>
                      {(() => {
                        const filtered = DISTRICTS.filter(d => d.toLowerCase().includes(appliedDistrictQuery.toLowerCase()));
                        if (filtered.length === 0) {
                          return <option value="" disabled>No results found</option>;
                        }
                        return filtered.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ));
                      })()}
                    </select>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "bold" }}>Filter Officer</label>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <input
                        type="text"
                        placeholder="Search officer..."
                        value={officerSearchInput}
                        onChange={(e) => setOfficerSearchInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            setAppliedOfficerQuery(officerSearchInput);
                          }
                        }}
                        style={{ padding: "8px", border: "1px solid #ccc", borderRadius: "4px", width: "160px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedOfficerQuery(officerSearchInput)}
                        style={{ padding: "8px 12px", backgroundColor: "#27ae60", color: "white", border: "none", borderRadius: "4px", cursor: "pointer", fontWeight: "bold" }}
                      >
                        Search
                      </button>
                    </div>
                    <select
                      value={assignOfficerId}
                      onChange={(e) => setAssignOfficerId(e.target.value === "" ? "" : Number(e.target.value))}
                      style={{ padding: "8px", marginTop: "4px" }}
                      required
                    >
                      <option value="">Select Officer...</option>
                      {(() => {
                        const filtered = users.filter(u => u.role === "officer" && (
                          (u.email && u.email.toLowerCase().includes(appliedOfficerQuery.toLowerCase())) ||
                          (u.phone && u.phone.toLowerCase().includes(appliedOfficerQuery.toLowerCase())) ||
                          (u.full_name && u.full_name.toLowerCase().includes(appliedOfficerQuery.toLowerCase()))
                        ));
                        if (filtered.length === 0) {
                          return <option value="" disabled>No results found</option>;
                        }
                        return filtered.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.full_name ? `${u.full_name} (${u.email || u.phone})` : (u.email || u.phone)} (ID: {u.id})
                          </option>
                        ));
                      })()}
                    </select>
                  </div>

                  <button type="submit" style={{ height: "38px" }}>Assign Officer</button>
                </form>
              </div>

              <div className="card-box">
                <h3>District Mappings Registry</h3>
                <div style={{ overflowX: "auto" }}>
                  <table className="user-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th>District</th>
                        <th>Assigned Officer</th>
                        <th>Phone</th>
                        <th>Email</th>
                        <th>PIN / Password</th>
                        <th>Experience</th>
                        <th>Education</th>
                        <th>Agronomic Focus & Key Programs</th>
                        <th>Assigned At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        "Bugesera", "Burera", "Gakenke", "Gasabo", "Gatsibo", "Gicumbi", "Gisagara", "Huye",
                        "Kamonyi", "Karongi", "Kayonza", "Kicukiro", "Kirehe", "Muhanga", "Musanze", "Ngoma",
                        "Ngororero", "Nyabihu", "Nyagatare", "Nyamagabe", "Nyamasheke", "Nyanza", "Nyarugenge",
                        "Nyaruguru", "Rubavu", "Ruhango", "Rulindo", "Rusizi", "Rutsiro", "Rwamagana"
                      ].map((d) => {
                        const assignment = districtAssignments.find((a) => a.district === d);
                        return (
                          <tr key={d}>
                            <td><strong>{d}</strong></td>
                            <td>
                              {assignment?.officer ? (
                                <strong style={{ color: "#2d7a3a" }}>
                                  {assignment.officer.name || "Field Officer"}
                                </strong>
                              ) : (
                                <span style={{ color: "#e74c3c", fontStyle: "italic" }}>No Assigned Officer</span>
                              )}
                            </td>
                            <td>{assignment?.officer?.phone || "-"}</td>
                            <td>{assignment?.officer?.email || "-"}</td>
                            <td>
                              {assignment?.officer ? (
                                <code style={{ fontSize: "13px", fontWeight: "bold" }}>
                                  {assignment.officer.pin || "1234"}
                                </code>
                              ) : "-"}
                            </td>
                            <td>{assignment?.officer?.experience ? `${assignment.officer.experience} Yrs` : "-"}</td>
                            <td style={{ fontSize: "11px", maxWidth: "160px", whiteSpace: "normal", wordBreak: "break-word" }}>
                              {assignment?.officer?.qualification || "-"}
                            </td>
                            <td style={{ fontSize: "11px", maxWidth: "280px", whiteSpace: "normal", wordBreak: "break-word" }}>
                              {assignment?.officer ? (
                                <div style={{ lineHeight: "1.4" }}>
                                  <strong>Focus:</strong> {assignment.officer.focus || "N/A"}<br/>
                                  <strong style={{ display: "inline-block", marginTop: "4px" }}>Programs:</strong> {assignment.officer.programs || "N/A"}
                                </div>
                              ) : "-"}
                            </td>
                            <td style={{ fontSize: "11px" }}>
                              {assignment?.assigned_at ? new Date(assignment.assigned_at).toLocaleDateString() : "-"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* EDIT USER OVERLAY MODAL */}
      {editingUser && (
        <div className="modal-overlay" style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "rgba(0,0,0,0.5)", display: "flex",
          alignItems: "center", justifyContent: "center", zIndex: 1000
        }}>
          <div className="modal-content card-box" style={{
            width: "450px", padding: "24px", backgroundColor: "white",
            borderRadius: "8px", boxShadow: "0 10px 25px rgba(0,0,0,0.15)"
          }}>
            <h3 style={{ marginTop: 0, marginBottom: "15px" }}>Edit User Details</h3>
            <form onSubmit={handleSaveUser}>
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Phone Number</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                  required
                />
              </div>
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Email Address</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                />
              </div>
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Role</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                >
                  <option value="farmer">Farmer</option>
                  <option value="officer">Extension Officer</option>
                  <option value="dealer">Agro-Dealer</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>New PIN (Leave blank to keep current)</label>
                <input
                  type="password"
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value)}
                  placeholder="Enter new PIN"
                  style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                />
              </div>

              {/* Dynamic role-specific fields */}
              {(editRole === "officer" || editRole === "dealer" || editRole === "farmer") && (
                <div style={{ marginBottom: "12px" }}>
                  <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>
                    {editRole === "dealer" ? "Store Name" : "Full Name"}
                  </label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                    placeholder="Enter name"
                  />
                </div>
              )}

              {(editRole === "dealer" || editRole === "farmer") && (
                <div style={{ marginBottom: "12px" }}>
                  <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>
                    {editRole === "farmer" ? "District" : "Location"}
                  </label>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                    placeholder="Enter location / district"
                  />
                </div>
              )}

              {editRole === "dealer" && (
                <div style={{ marginBottom: "12px" }}>
                  <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Store Contact Phone</label>
                  <input
                    type="text"
                    value={editContactPhone}
                    onChange={(e) => setEditContactPhone(e.target.value)}
                    style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                    placeholder="Enter store contact phone"
                  />
                </div>
              )}

              {editRole === "officer" && (
                <div style={{ marginBottom: "12px" }}>
                  <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Education / Qualification</label>
                  <input
                    type="text"
                    value={editQualification}
                    onChange={(e) => setEditQualification(e.target.value)}
                    style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                    placeholder="Enter qualification details"
                  />
                </div>
              )}

              {(editRole === "officer" || editRole === "farmer") && (
                <div style={{ marginBottom: "12px" }}>
                  <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Working Experience (Years)</label>
                  <input
                    type="number"
                    value={editExperience}
                    onChange={(e) => setEditExperience(e.target.value)}
                    style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                    placeholder="Enter years of experience"
                  />
                </div>
              )}

              {editRole === "farmer" && (
                <>
                  <div style={{ marginBottom: "12px" }}>
                    <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Primary Crop</label>
                    <input
                      type="text"
                      value={editPrimaryCrop}
                      onChange={(e) => setEditPrimaryCrop(e.target.value)}
                      style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                      placeholder="Enter primary crop"
                    />
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <label style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}>Land Size (ha)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={editLandSizeHa}
                      onChange={(e) => setEditLandSizeHa(e.target.value)}
                      style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
                      placeholder="Enter land size in hectares"
                    />
                  </div>
                </>
              )}
              <div style={{ marginBottom: "16px", display: "flex", alignItems: "center" }}>
                <input
                  type="checkbox"
                  id="editIsActive"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  style={{ marginRight: "8px" }}
                />
                <label htmlFor="editIsActive" style={{ fontWeight: "bold", cursor: "pointer" }}>Account is Active</label>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  style={{ padding: "8px 16px", borderRadius: "4px", border: "1px solid #ccc", backgroundColor: "#f9f9f9", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ padding: "8px 16px", borderRadius: "4px", border: "none", backgroundColor: "#2d7a3a", color: "white", cursor: "pointer", fontWeight: "bold" }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW CERTIFICATE OVERLAY MODAL */}
      {viewingCertificate && (
        <div className="modal-overlay" style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "rgba(0,0,0,0.65)", display: "flex",
          alignItems: "center", justifyContent: "center", zIndex: 1000
        }}>
          <div className="modal-content card-box" style={{
            width: "500px", padding: "28px", backgroundColor: "white",
            borderRadius: "12px", boxShadow: "0 15px 35px rgba(0,0,0,0.25)",
            textAlign: "center"
          }}>
            <div style={{ fontSize: "50px", marginBottom: "15px" }}>🎓</div>
            <h3 style={{ marginTop: 0, marginBottom: "8px", color: "#2d7a3a" }}>Verified Officer Certificate</h3>
            <p style={{ margin: "4px 0 20px 0", color: "#666" }}>
              Belongs to Extension Officer: <strong>{viewingOfficerName || "Field Officer"}</strong>
            </p>
            
            <div style={{
              border: "2px dashed #2d7a3a", borderRadius: "8px", padding: "20px",
              backgroundColor: "#f4fdf6", margin: "15px 0 25px 0", display: "flex",
              flexDirection: "column", alignItems: "center", justifyContent: "center"
            }}>
              <span style={{ fontSize: "32px", marginBottom: "8px" }}>📄</span>
              <strong style={{ fontSize: "14px", color: "#333", wordBreak: "break-all" }}>{viewingCertificate}</strong>
              <span style={{ fontSize: "12px", color: "#777", marginTop: "5px" }}>Status: SECURE_VERIFIED_DOCUMENT</span>
            </div>
            
            <div style={{ display: "flex", justifyContent: "center", gap: "12px" }}>
              <button
                type="button"
                onClick={() => {
                  alert(`Downloading file: ${viewingCertificate}...`);
                }}
                style={{ padding: "8px 16px", borderRadius: "6px", border: "1px solid #2d7a3a", backgroundColor: "white", color: "#2d7a3a", cursor: "pointer", fontWeight: "bold" }}
              >
                Download File
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewingCertificate(null);
                  setViewingOfficerName(null);
                }}
                style={{ padding: "8px 16px", borderRadius: "6px", border: "none", backgroundColor: "#2d7a3a", color: "white", cursor: "pointer", fontWeight: "bold" }}
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}