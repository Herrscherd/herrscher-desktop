import en from "./en.json";
import fr from "./fr.json";

export type Language = "fr" | "en";
export type MessageKey = keyof typeof fr;

const catalogs: Record<Language, Record<MessageKey, string>> = { fr, en };

export function detectLanguage(tags: readonly string[]): Language {
  const primary = tags[0]?.slice(0, 2).toLowerCase();
  return primary === "en" ? "en" : "fr";
}

export function translator(language: Language): (key: MessageKey) => string {
  const catalog = catalogs[language];
  return (key) => catalog[key];
}
