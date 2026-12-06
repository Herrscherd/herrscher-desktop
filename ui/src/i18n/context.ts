import { getContext, setContext } from "svelte";
import { type Language, type Translate, translator } from ".";

export interface Locale {
  language: Language;
  t: Translate;
}

const localeKey = Symbol("locale");

export function provideLocale(language: Language): Locale {
  return setContext(localeKey, { language, t: translator(language) });
}

export function useLocale(): Locale {
  return getContext<Locale>(localeKey);
}
