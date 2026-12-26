import type { Language } from "../i18n";

export type PluralForm = "one" | "other";

export function pluralForm(language: Language, count: number): PluralForm {
  return new Intl.PluralRules(language).select(count) === "one" ? "one" : "other";
}
