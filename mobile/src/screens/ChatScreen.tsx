import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useAuthStore } from "../store/useAuthStore";
import { useRecommendationStore } from "../store/useRecommendationStore";
import { useChatStore, MessageRecord } from "../store/useChatStore";
import { COLORS, BORDER_RADIUS, SPACING, SHADOWS } from "../utils/theme";
import { api } from "../services/api";
import {
  getCachedChatHistory,
  saveOfflineChatHistory,
} from "../services/offlineDb";

const isFemaleName = (name: string): boolean => {
  if (!name) return false;
  const nameLower = name.toLowerCase();
  const femaleIndicators = [
    "claudine", "chantal", "solange", "aline", "sandrine", "diane", "jeanne", "josiane", 
    "liliane", "beata", "clarisse", "grace", "alice", "jeannette", "florence", "angelique", 
    "esperance", "valentine", "odette", "vestine", "vestina", "consolee", "jacqueline", 
    "beatrice", "christine", "speciose", "epiphanie", "devota", "goretti", "joyce", "peace", 
    "hope", "gloria", "divine", "marie", "clara", "carine", "nadine", "emilienne", "seraphine",
    "rose", "rosine", "jacky", "bernadette", "rebecca", "sarah", "ruth", "esther", "keza",
    "mutoni", "umutoni", "kamanzi", "uwera", "ingabire", "ishimwe","uwase", 
    "umuhoza", "umulisa", "umurerwa", "umwiza", "uwamariya", 
  "uwimbabazi", "uwineza", "uwizera", "ineza", "isimbi", "isaro", 
  "akeza", "rwiza", "isange", "isheja", "giramata", "kirezi", 
  "mutesi", "sano", "iradukunda", "irakoze", "uwimana", "akimana", 
  "niyonsenga", "niyogisubizo", "igiraneza", "lucie", "emmy", "fiona", 
  "cynthia", "odile", "marthe", "agnes", "gisele"
  ];
  const femaleSubstrings = [
    "uwa", "uwi", "nyira", "mutoni", "keza", "mwiza", "sheja", "mariya", "claud", "chant", "solan", 
    "sandr", "josi", "lili", "clari", "jeann", "angel", "esper", "valen", "odet", "vest", "consol", 
    "jacq", "beatr", "christ", "specio", "epiph", "devo", "goret", "joyce", "divin"
  ];
  const words = nameLower.split(/\s+/);
  for (const word of words) {
    if (femaleIndicators.includes(word)) return true;
    for (const sub of femaleSubstrings) {
      if (word.startsWith(sub) || (["mariya", "mutoni", "keza", "mwiza"].includes(sub) && word.includes(sub))) {
        return true;
      }
    }
  }
  return false;
};

export const ChatScreen = () => {
  const user = useAuthStore((state) => state.user);
  const { activeRecommendation } = useRecommendationStore();
  const { messages, isTyping, isLoading, setMessages, addMessage, setTyping } = useChatStore();

  const [inputMsg, setInputMsg] = useState("");
  const [lang, setLang] = useState<"en" | "rw">("en");
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (activeRecommendation) {
      loadChatLogs(activeRecommendation.id);
    }
  }, [activeRecommendation]);

  const loadChatLogs = async (recId: number) => {
    // 1. Load offline history first
    const cachedHistory = getCachedChatHistory(recId);
    
    // 2. Generate auto first message if cache is completely empty
    if (cachedHistory.length === 0) {
      const name = user?.fullName || "Farmer";
      const isFemale = isFemaleName(name);
      const nameGreeting = isFemale ? `Madam ${name}` : name;
      const welcomeMsg: MessageRecord = {
        id: -1,
        role: "assistant",
        content: `Hello ${nameGreeting}! I have reviewed your recommendation for ${activeRecommendation?.crop_type} in ${activeRecommendation?.season}. Would you like me to explain it in Kinyarwanda or English?`,
        language: "en",
        created_at: new Date().toISOString(),
      };
      setMessages([welcomeMsg]);
      saveOfflineChatHistory(recId, [welcomeMsg]);
    } else {
      setMessages(cachedHistory);
    }

    try {
      // 3. Query online history
      const res = await api.get(`/api/v1/chat/${recId}/history`);
      if (res.data && res.data.length > 0) {
        setMessages(res.data);
        saveOfflineChatHistory(recId, res.data);
      }
    } catch (e) {
      console.log("Offline mode: loaded read-only chat logs from SQLite.");
    }
  };

  const handleSendMessage = async () => {
    if (!inputMsg.trim() || !activeRecommendation) return;

    const userMessage: MessageRecord = {
      id: Date.now(),
      role: "user",
      content: inputMsg.trim(),
      language: lang,
      created_at: new Date().toISOString(),
    };

    addMessage(userMessage);
    setInputMsg("");
    setTyping(true);

    // Scroll to bottom immediately
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      // Hit chat endpoint
      const res = await api.post(`/api/v1/chat/${activeRecommendation.id}`, {
        content: userMessage.content,
        language: lang,
      });

      const assistantMsg: MessageRecord = {
        id: Date.now() + 1,
        role: "assistant",
        content: res.data.response,
        language: res.data.language,
        created_at: new Date().toISOString(),
      };

      addMessage(assistantMsg);
      
      // Cache chat logs locally
      const currentHistory = [...useChatStore.getState().messages];
      saveOfflineChatHistory(activeRecommendation.id, currentHistory);

    } catch (e) {
      console.log("Chat failed online, initiating local multilingual NLP fallback reply.");
      
      // LOCAL FALLBACK CHAT RESPONSE GENERATOR
      const q = userMessage.content.toLowerCase();
      let reply = "";
      
      const kinyWords = [
        "ifumbire", "imbuto", "yego", "muraho", "inyanya", "amasaka", "imirima", "isuri",
        "amaterasi", "gusarura", "umusaruro", "imiti", "indwara", "ubutaka", "amakuru", 
        "bite", "mwiriwe", "mwaramutse", "gute", "iki", "ndashaka", "kubaza", "ikibazo",
        "umuhinzi", "akarere", "amasaha", "uraho", "kugira", "neza", "amakosa", "inyongeramusaruro",
        "umwongerampuzabikorwa", "amabwiriza", "umurima", "guhinga", "igihingwa"
      ];
      const kinyCommon = ["ko", "se", "mu", "ku", "ya", "za", "wa", "ba", "ni", "no", "na", "ngo", "yo", "wo"];
      const wordsInQ = q.split(/\s+/);
      const isKiny = kinyWords.some(w => q.includes(w)) || kinyCommon.some(w => wordsInQ.includes(w)) || lang === "rw";

      const fert = `${activeRecommendation.fertilizer_qty_kg_ha} kg of ${activeRecommendation.fertilizer_type}`;
      const seed = activeRecommendation.seed_variety;
      const crop = activeRecommendation.crop_type;

      const fullName = user?.fullName || "Farmer";
      const isFemale = isFemaleName(fullName);
      const nameEn = isFemale ? `Madam ${fullName}` : fullName;
      const nameRw = isFemale ? `Madamu ${fullName}` : fullName;

      if (isKiny) {
        if (q.includes("ifumbire") || q.includes("fertilizer")) {
          reply = `Nyamuneka ${nameRw}, amabwiriza avuga ko ugomba gukoresha ${fert} kuri hegitari yawe. Ibi bikaza guha ubutaka bwawe intungamubiri zikwiriye.`;
        } else if (q.includes("imbuto") || q.includes("seed")) {
          reply = `Ku bijyanye n'imbuto ${nameRw}, ugomba gutera imbuto y'indobanure ya **${seed}** kuko ariyo yiyongera umusaruro cyane muri uyu murenge.`;
        } else {
          reply = `Muraho ${nameRw}! Inyandiko yawe y'ihinga ry'ibihingwa bya ${crop} irasaba gukoresha ${fert} ndetse n'imbuto y'indobanure ya ${seed}. Hari ikindi nkusobanurira?`;
        }
      } else {
        if (q.includes("fertilizer")) {
          reply = `Hello ${nameEn}! You are recommended to apply ${fert} per hectare. This supports healthy soil nitrogen levels for your ${crop}.`;
        } else if (q.includes("seed")) {
          reply = `For ${crop}, ${nameEn}, the recommended seed variety is **${seed}** which is optimized for Rwanda ${activeRecommendation.season} conditions.`;
        } else {
          reply = `Hello ${nameEn}! I have reviewed your recommendation. You are advised to use ${fert} and seed variety **${seed}** for your ${crop}. Ask me anything!`;
        }
      }

      const assistantMsg: MessageRecord = {
        id: Date.now() + 1,
        role: "assistant",
        content: reply,
        language: lang,
        created_at: new Date().toISOString(),
      };

      addMessage(assistantMsg);
      const currentHistory = [...useChatStore.getState().messages];
      saveOfflineChatHistory(activeRecommendation.id, currentHistory);
    } finally {
      setTyping(false);
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const toggleLanguage = () => {
    setLang(lang === "en" ? "rw" : "en");
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      {/* Custom Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.avatarEmoji}>🤖</Text>
          <View>
            <Text style={styles.headerTitle}>AgriSmart Assistant</Text>
            <Text style={styles.headerStatus}>{isTyping ? "Typing..." : "Online Advice"}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.langToggle} onPress={toggleLanguage}>
          <Text style={styles.langToggleText}>
            {lang === "en" ? "🇬🇧 EN" : "🇷🇼 RW"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Message List */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.chatScroll}
        contentContainerStyle={styles.chatScrollContent}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((item) => {
          const isUser = item.role === "user";
          return (
            <View key={item.id} style={[styles.bubbleWrapper, isUser ? styles.wrapperRight : styles.wrapperLeft]}>
              {!isUser && (
                <View style={styles.aiAvatar}>
                  <Text style={styles.aiAvatarText}>🌾</Text>
                </View>
              )}
              <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
                <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : styles.bubbleTextAI]}>
                  {item.content}
                </Text>
              </View>
            </View>
          );
        })}

        {isTyping && (
          <View style={[styles.bubbleWrapper, styles.wrapperLeft]}>
            <View style={styles.aiAvatar}>
              <Text style={styles.aiAvatarText}>🌾</Text>
            </View>
            <View style={[styles.bubble, styles.bubbleAI, styles.typingBubble]}>
              <ActivityIndicator size="small" color={COLORS.primary} />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Input Row */}
      <View style={styles.inputArea}>
        <TextInput
          style={styles.chatInput}
          placeholder={lang === "en" ? "Ask a question..." : "Baza ikibazo..."}
          value={inputMsg}
          onChangeText={setInputMsg}
          multiline
        />
        <TouchableOpacity style={styles.sendButton} onPress={handleSendMessage}>
          <Text style={styles.sendButtonText}>➔</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

// ================= STYLES =================
const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.white,
    paddingTop: 45,
    paddingBottom: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.light,
  },
  headerTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarEmoji: {
    fontSize: 28,
    marginRight: SPACING.sm,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textPrimary,
  },
  headerStatus: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: "500",
  },
  langToggle: {
    backgroundColor: "rgba(45, 122, 58, 0.1)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BORDER_RADIUS.button,
  },
  langToggleText: {
    fontSize: 12,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  chatScroll: {
    flex: 1,
    paddingHorizontal: SPACING.md,
  },
  chatScrollContent: {
    paddingVertical: SPACING.md,
  },
  bubbleWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginVertical: SPACING.xs,
    maxWidth: "85%",
  },
  wrapperRight: {
    alignSelf: "flex-end",
  },
  wrapperLeft: {
    alignSelf: "flex-start",
  },
  aiAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  aiAvatarText: {
    fontSize: 13,
  },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    ...SHADOWS.light,
  },
  bubbleUser: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 2,
  },
  bubbleAI: {
    backgroundColor: COLORS.white,
    borderBottomLeftRadius: 2,
    borderWidth: 0.5,
    borderColor: COLORS.border,
  },
  typingBubble: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 20,
  },
  bubbleTextUser: {
    color: COLORS.white,
  },
  bubbleTextAI: {
    color: COLORS.textPrimary,
  },
  inputArea: {
    flexDirection: "row",
    alignItems: "center",
    padding: SPACING.sm,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  chatInput: {
    flex: 1,
    maxHeight: 80,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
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
    fontSize: 16,
    fontWeight: "bold",
  },
});
