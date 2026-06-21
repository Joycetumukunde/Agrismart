import { useAuthStore } from "../store/useAuthStore";
import en from "../locales/en.json";
import rw from "../locales/rw.json";

const translations: Record<"en" | "rw", any> = {
  en,
  rw,
};

export const translate = (keyPath: string, defaultValue?: string): string => {
  const user = useAuthStore.getState().user;
  const lang = user?.language || "en";
  
  const dict = translations[lang] || en;
  const parts = keyPath.split(".");
  let val: any = dict;
  
  for (const part of parts) {
    if (val && typeof val === "object" && part in val) {
      val = val[part];
    } else {
      return defaultValue || keyPath;
    }
  }
  
  if (typeof val === "string") {
    return val;
  }
  
  return defaultValue || keyPath;
};

export const useTranslation = () => {
  const user = useAuthStore((state) => state.user);
  const lang = user?.language || "en";
  
  const t = (keyPath: string, defaultValue?: string): string => {
    const dict = translations[lang] || en;
    const parts = keyPath.split(".");
    let val: any = dict;
    
    for (const part of parts) {
      if (val && typeof val === "object" && part in val) {
        val = val[part];
      } else {
        return defaultValue || keyPath;
      }
    }
    
    if (typeof val === "string") {
      return val;
    }
    
    return defaultValue || keyPath;
  };
  
  return { t, lang };
};
