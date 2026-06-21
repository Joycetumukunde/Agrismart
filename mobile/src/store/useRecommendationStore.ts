import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface RecommendationRecord {
  id: number;
  farmer_id: number;
  crop_type: string;
  season: string;
  soil_condition?: string;
  budget_rwf: number;
  budget_seasons: number;
  land_size_ha: number;
  fertilizer_type: string;
  fertilizer_qty_kg_ha: number;
  seed_variety: string;
  pesticide_needed: boolean;
  pesticide_type: string;
  confidence_score: number;
  created_at: string;
}

interface RecommendationState {
  history: RecommendationRecord[];
  activeRecommendation: RecommendationRecord | null;
  isLoading: boolean;
  
  // Actions
  setHistory: (history: RecommendationRecord[]) => Promise<void>;
  addRecommendation: (rec: RecommendationRecord) => Promise<void>;
  setActiveRecommendation: (rec: RecommendationRecord | null) => void;
  loadCachedRecommendations: () => Promise<void>;
}

export const useRecommendationStore = create<RecommendationState>((set, get) => ({
  history: [],
  activeRecommendation: null,
  isLoading: false,

  setHistory: async (history) => {
    try {
      await AsyncStorage.setItem("cached_recommendations", JSON.stringify(history));
      set({ history });
    } catch (e) {
      console.error("Error caching recommendations", e);
    }
  },

  addRecommendation: async (rec) => {
    try {
      const currentHistory = get().history;
      const updated = [rec, ...currentHistory];
      await AsyncStorage.setItem("cached_recommendations", JSON.stringify(updated));
      set({ history: updated, activeRecommendation: rec });
    } catch (e) {
      console.error("Error adding recommendation to history", e);
    }
  },

  setActiveRecommendation: (rec) => {
    set({ activeRecommendation: rec });
  },

  loadCachedRecommendations: async () => {
    try {
      const cached = await AsyncStorage.getItem("cached_recommendations");
      if (cached) {
        set({ history: JSON.parse(cached) });
      }
    } catch (e) {
      console.error("Failed to load cached recommendations", e);
    }
  },
}));
