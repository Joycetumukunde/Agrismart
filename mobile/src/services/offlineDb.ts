import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Lazy-load expo-sqlite only on native platforms to prevent web compiler crashes
let db: any = null;

if (Platform.OS !== "web") {
  try {
    const SQLite = require("expo-sqlite");
    db = SQLite.openDatabaseSync("agrismart_cache.db");
  } catch (err) {
    console.warn("Failed to initialize native SQLite. Falling back.", err);
  }
}

// In-memory fallback cache for Web preview
const webProfileCache: any = { profile: null };

export const initOfflineDb = (): void => {
  if (Platform.OS === "web" || !db) {
    console.log("Web Mode / SQLite Mock: Core offline features will utilize AsyncStorage/Memory.");
    return;
  }

  try {
    // Schema migration check: drop outdated cache tables if they lack newer columns
    try {
      db.getAllSync("SELECT crop_season_a FROM farmer_profile LIMIT 1;");
    } catch (e) {
      console.log("Schema migration: dropping outdated farmer_profile table...");
      db.execSync("DROP TABLE IF EXISTS farmer_profile;");
    }

    try {
      db.getAllSync("SELECT confidence_score, budget_seasons FROM cached_recommendations LIMIT 1;");
    } catch (e) {
      console.log("Schema migration: dropping outdated cached_recommendations table...");
      db.execSync("DROP TABLE IF EXISTS cached_recommendations;");
    }

    // 1. Create Farmer Profile cache table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS farmer_profile (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER UNIQUE,
        full_name TEXT,
        district TEXT,
        land_size_ha REAL,
        soil_type TEXT,
        primary_crop TEXT,
        crop_season_a TEXT,
        crop_season_b TEXT,
        crop_season_c TEXT,
        farming_experience_years INTEGER,
        nearest_dealer_id INTEGER
      );
    `);

    // 2. Create Recommendations cache table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS cached_recommendations (
        id INTEGER PRIMARY KEY,
        crop_type TEXT,
        season TEXT,
        soil_condition TEXT,
        budget_rwf REAL,
        budget_seasons INTEGER,
        land_size_ha REAL,
        fertilizer_type TEXT,
        fertilizer_qty_kg_ha REAL,
        seed_variety TEXT,
        pesticide_needed INTEGER,
        pesticide_type TEXT,
        confidence_score REAL,
        created_at TEXT
      );
    `);

    // 3. Create Chat Messages cache table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS cached_chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recommendation_id INTEGER,
        role TEXT,
        content TEXT,
        language TEXT,
        created_at TEXT
      );
    `);

    // 4. Create Sync Queue table for background jobs upon reconnection
    db.execSync(`
      CREATE TABLE IF NOT EXISTS offline_actions_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        endpoint TEXT,
        method TEXT,
        payload TEXT,
        created_at TEXT
      );
    `);

    console.log("Local SQLite offline cache database initialized successfully.");
  } catch (e) {
    console.error("Failed to initialize SQLite offline tables", e);
  }
};

// ================= PROFILE CACHING =================

export const saveOfflineProfile = (profile: any): void => {
  if (Platform.OS === "web" || !db) {
    webProfileCache.profile = profile;
    AsyncStorage.setItem("web_cached_profile", JSON.stringify(profile));
    return;
  }

  try {
    db.runSync(
      `INSERT OR REPLACE INTO farmer_profile 
       (user_id, full_name, district, land_size_ha, soil_type, primary_crop, crop_season_a, crop_season_b, crop_season_c, farming_experience_years, nearest_dealer_id) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        profile.user_id,
        profile.full_name,
        profile.district,
        profile.land_size_ha,
        profile.soil_type,
        profile.primary_crop,
        profile.crop_season_a,
        profile.crop_season_b,
        profile.crop_season_c,
        profile.farming_experience_years,
        profile.nearest_dealer_id,
      ]
    );
  } catch (e) {
    console.error("Error saving profile to SQLite cache", e);
  }
};

export const getCachedProfile = (): any | null => {
  if (Platform.OS === "web" || !db) {
    // Attempt load synchronously via in-memory, or read asynchronously for future mounts
    return webProfileCache.profile;
  }

  try {
    const results: any[] = db.getAllSync("SELECT * FROM farmer_profile LIMIT 1;");
    return results.length > 0 ? results[0] : null;
  } catch (e) {
    console.error("Error loading profile from SQLite cache", e);
    return null;
  }
};

// ================= RECOMMENDATION CACHING =================

export const saveOfflineRecommendations = (recs: any[]): void => {
  if (Platform.OS === "web" || !db) {
    AsyncStorage.setItem("cached_recommendations", JSON.stringify(recs));
    return;
  }

  try {
    db.runSync("DELETE FROM cached_recommendations;"); 
    for (const rec of recs) {
      db.runSync(
        `INSERT OR REPLACE INTO cached_recommendations 
         (id, crop_type, season, soil_condition, budget_rwf, budget_seasons, land_size_ha, fertilizer_type, fertilizer_qty_kg_ha, seed_variety, pesticide_needed, pesticide_type, confidence_score, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          rec.id,
          rec.crop_type,
          rec.season,
          rec.soil_condition,
          rec.budget_rwf,
          rec.budget_seasons,
          rec.land_size_ha,
          rec.fertilizer_type,
          rec.fertilizer_qty_kg_ha,
          rec.seed_variety,
          rec.pesticide_needed ? 1 : 0,
          rec.pesticide_type,
          rec.confidence_score,
          rec.created_at,
        ]
      );
    }
  } catch (e) {
    console.error("Error saving recommendations to SQLite cache", e);
  }
};

export const getCachedRecommendations = (): any[] => {
  if (Platform.OS === "web" || !db) {
    return []; // Handled directly in zustand store by reading AsyncStorage "cached_recommendations"
  }

  try {
    const results: any[] = db.getAllSync("SELECT * FROM cached_recommendations ORDER BY created_at DESC;");
    return results.map((r) => ({
      ...r,
      pesticide_needed: r.pesticide_needed === 1,
    }));
  } catch (e) {
    console.error("Error loading recommendations from SQLite cache", e);
    return [];
  }
};

// ================= CHAT LOGS CACHING =================

export const saveOfflineChatHistory = (recId: number, messages: any[]): void => {
  if (Platform.OS === "web" || !db) {
    AsyncStorage.setItem(`cached_chat_${recId}`, JSON.stringify(messages));
    return;
  }

  try {
    db.runSync("DELETE FROM cached_chat_messages WHERE recommendation_id = ?;", [recId]);
    for (const msg of messages) {
      db.runSync(
        `INSERT INTO cached_chat_messages (recommendation_id, role, content, language, created_at) 
         VALUES (?, ?, ?, ?, ?);`,
        [recId, msg.role, msg.content, msg.language, msg.created_at]
      );
    }
  } catch (e) {
    console.error("Error saving chat logs to SQLite cache", e);
  }
};

export const getCachedChatHistory = (recId: number): any[] => {
  if (Platform.OS === "web" || !db) {
    return []; // Handled in zustand store
  }

  try {
    return db.getAllSync(
      "SELECT * FROM cached_chat_messages WHERE recommendation_id = ? ORDER BY id ASC;",
      [recId]
    );
  } catch (e) {
    console.error("Error loading chat logs from SQLite cache", e);
    return [];
  }
};

// ================= OFFLINE SYNC ACTIONS QUEUE =================

export const queueOfflineAction = (endpoint: string, method: string, payload: any): void => {
  if (Platform.OS === "web" || !db) {
    console.log(`Web Sync Queue mock: [${method}] ${endpoint}`);
    return;
  }

  try {
    db.runSync(
      `INSERT INTO offline_actions_queue (endpoint, method, payload, created_at) 
       VALUES (?, ?, ?, ?);`,
      [endpoint, method, JSON.stringify(payload), new Date().toISOString()]
    );
    console.log(`Action queued offline: [${method}] ${endpoint}`);
  } catch (e) {
    console.error("Error queuing offline action", e);
  }
};

export const getOfflineQueue = (): any[] => {
  if (Platform.OS === "web" || !db) return [];
  try {
    return db.getAllSync("SELECT * FROM offline_actions_queue ORDER BY id ASC;");
  } catch (e) {
    console.error("Error loading offline queue", e);
    return [];
  }
};

export const deleteQueueAction = (id: number): void => {
  if (Platform.OS === "web" || !db) return;
  try {
    db.runSync("DELETE FROM offline_actions_queue WHERE id = ?;", [id]);
  } catch (e) {
    console.error("Error deleting queue action", e);
  }
};

export const updateQueueActionPayload = (id: number, payload: any): void => {
  if (Platform.OS === "web" || !db) return;
  try {
    db.runSync(
      "UPDATE offline_actions_queue SET payload = ? WHERE id = ?;",
      [JSON.stringify(payload), id]
    );
    console.log(`[Offline Cache] Updated action ID ${id} payload successfully.`);
  } catch (e) {
    console.error("Error updating queue action payload", e);
  }
};

// Initialize asynchronously loading cache on web mount
if (Platform.OS === "web") {
  try {
    AsyncStorage.getItem("web_cached_profile")
      .then((val) => {
        if (val) webProfileCache.profile = JSON.parse(val);
      })
      .catch((err) => {
        console.warn("AsyncStorage read failed offline. Falling back to memory.", err);
      });
  } catch (err) {
    console.warn("AsyncStorage not initialized on Web boot. Falling back.", err);
  }
}
