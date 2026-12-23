import { decodeJson } from "../model/wire";
import { tolerates } from "../protocol/guard";
import type * as Wire from "../protocol/types";
import { validateUICatalogBundle } from "../protocol/validators";
import type { Language } from ".";

export type PluralForm = "zero" | "one" | "two" | "few" | "many" | "other";

export type PluginMessage = Partial<Record<PluralForm, string>> & { other: string };

export interface PluginCatalog {
  kind: string;
  messages: Record<string, PluginMessage>;
}

export type PluginParams = Record<string, string | number>;

export function parseCatalogs(json: string): PluginCatalog[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  return decoded.flatMap((item) =>
    tolerates(validateUICatalogBundle, item) ? (catalogOf(item) ?? []) : [],
  );
}

function catalogOf(catalog: Partial<Wire.UICatalogBundle>): PluginCatalog | null {
  const kind = catalog.kind ?? "";
  if (kind === "") {
    return null;
  }
  const messages: Record<string, PluginMessage> = {};
  for (const [key, message] of Object.entries(catalog.messages ?? {})) {
    const parsed = messageOf(message);
    if (parsed !== null) {
      messages[key] = parsed;
    }
  }
  return { kind, messages };
}

function messageOf(message: Partial<Wire.UIMessage>): PluginMessage | null {
  const other = message.other ?? "";
  if (other === "") {
    return null;
  }
  const parsed: PluginMessage = { other };
  for (const form of ["zero", "one", "two", "few", "many"] as const) {
    const text = message[form];
    if (text !== undefined) {
      parsed[form] = text;
    }
  }
  return parsed;
}

export function translatePlugin(
  catalogs: PluginCatalog[],
  language: Language,
  kind: string,
  key: string,
  params: PluginParams = {},
): string {
  const message = catalogs.find((catalog) => catalog.kind === kind)?.messages[key];
  if (message === undefined) {
    return key;
  }
  const template = message[pluralFormOf(params, language)] ?? message.other;
  return substitute(template, params);
}

function pluralFormOf(params: PluginParams, language: Language): PluralForm {
  const count = params.Count;
  if (typeof count !== "number") {
    return "other";
  }
  return new Intl.PluralRules(language).select(count) as PluralForm;
}

function substitute(template: string, params: PluginParams): string {
  return template.replace(/\{\{\s*\.(\w+)\s*\}\}/g, (placeholder, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : placeholder,
  );
}
