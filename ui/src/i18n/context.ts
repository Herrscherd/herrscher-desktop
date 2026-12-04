import { getContext, setContext } from "svelte";
import { type Language, type MessageKey, translator } from ".";

export interface Locale {
  language: Language;
  t: (key: MessageKey) => string;
}

const localeKey = Symbol("locale");

export function provideLocale(language: Language): Locale {
  return setContext(localeKey, { language, t: translator(language) });
}

export function useLocale(): Locale {
  return getContext<Locale>(localeKey);
}
