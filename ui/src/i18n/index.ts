import type { Language } from "../bridge/commands";
import en from "./en.json";
import fr from "./fr.json";

export type { Language };
export type MessageKey = keyof typeof fr;

const catalogs: Record<Language, Record<MessageKey, string>> = { fr, en };

export function detectLanguage(tags: readonly string[]): Language {
  const primary = tags[0]?.slice(0, 2).toLowerCase();
  return primary === "en" ? "en" : "fr";
}

export type MessageParams = Record<string, string | number>;

export type Translate = (key: MessageKey, params?: MessageParams) => string;

export function joinedNames(names: readonly string[], language: Language): string {
  return new Intl.ListFormat(language, { style: "long", type: "conjunction" }).format(names);
}

export function alternativeNames(names: readonly string[], language: Language): string {
  return new Intl.ListFormat(language, { style: "long", type: "disjunction" }).format(names);
}

export function joinedClauses(clauses: readonly string[], t: Translate): string {
  const filled = clauses.filter((clause) => clause !== "");
  return filled.length === 0
    ? ""
    : filled.reduce((before, after) => t("text.clauses", { before, after }));
}

export function translator(language: Language): Translate {
  const catalog = catalogs[language];
  return (key, params) =>
    catalog[key].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      params !== undefined && name in params ? String(params[name]) : placeholder,
    );
}
