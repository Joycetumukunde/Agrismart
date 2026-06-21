import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface MessageRecord {
  id: number;
  role: "user" | "assistant";
  content: string;
  language: string;
  created_at: string;
}

interface ChatState {
  messages: MessageRecord[];
  isTyping: boolean;
  isLoading: boolean;
  
  // Actions
  setMessages: (messages: MessageRecord[]) => void;
  addMessage: (msg: MessageRecord) => void;
  setTyping: (isTyping: boolean) => void;
  cacheChatHistory: (recId: number, chatLogs: MessageRecord[]) => Promise<void>;
  loadCachedChatHistory: (recId: number) => Promise<void>;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  isTyping: false,
  isLoading: false,

  setMessages: (messages) => {
    set({ messages });
  },

  addMessage: (msg) => {
    set({ messages: [...get().messages, msg] });
  },

  setTyping: (isTyping) => {
    set({ isTyping });
  },

  cacheChatHistory: async (recId, chatLogs) => {
    try {
      await AsyncStorage.setItem(`cached_chat_${recId}`, JSON.stringify(chatLogs));
    } catch (e) {
      console.error("Error caching chat logs", e);
    }
  },

  loadCachedChatHistory: async (recId) => {
    try {
      const cached = await AsyncStorage.getItem(`cached_chat_${recId}`);
      if (cached) {
        set({ messages: JSON.parse(cached) });
      } else {
        set({ messages: [] });
      }
    } catch (e) {
      console.error("Failed to load cached chat logs", e);
    }
  },
}));
