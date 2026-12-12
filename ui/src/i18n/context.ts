import { getContext, setContext } from "svelte";
import type { Text } from "../model/registry";
import { type Language, type Translate, translator } from ".";
import type { PluginParams } from "./plugin";
import { PluginCatalogs } from "./pluginCatalogs.svelte";

export interface Locale {
  language: Language;
  t: Translate;
  tp: (kind: string, key: string, params?: PluginParams) => string;
  label: (text: Text) => string;
  catalogs: PluginCatalogs;
}

const localeKey = Symbol("locale");

export function provideLocale(language: Language): Locale {
  const catalogs = new PluginCatalogs(language);
  const t = translator(language);
  const tp = (kind: string, key: string, params?: PluginParams) =>
    catalogs.translate(kind, key, params);
  return setContext(localeKey, {
    language,
    t,
    tp,
    label: (text) => (text.kind === null ? t(text.key) : tp(text.kind, text.key)),
    catalogs,
  });
}

export function useLocale(): Locale {
  return getContext<Locale>(localeKey);
}
