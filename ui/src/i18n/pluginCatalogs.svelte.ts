import type { Language } from ".";
import { type PluginCatalog, type PluginParams, translatePlugin } from "./plugin";

export class PluginCatalogs {
  readonly language: Language;
  #byLanguage = $state<Record<string, PluginCatalog[]>>({});

  constructor(language: Language) {
    this.language = language;
  }

  replace(catalogs: PluginCatalog[]) {
    this.#byLanguage = { ...this.#byLanguage, [this.language]: catalogs };
  }

  translate(kind: string, key: string, params?: PluginParams): string {
    return translatePlugin(this.#byLanguage[this.language] ?? [], this.language, kind, key, params);
  }
}
