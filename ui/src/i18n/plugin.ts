import { decodeJson, isRow } from "../model/wire";
import type { Language } from ".";

export type PluralForm = "zero" | "one" | "two" | "few" | "many" | "other";

const pluralForms: readonly PluralForm[] = ["zero", "one", "two", "few", "many", "other"];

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
  return decoded.flatMap((item) => parseCatalog(item) ?? []);
}

function parseCatalog(value: unknown): PluginCatalog | null {
  if (
    !isRow(value) ||
    typeof value.kind !== "string" ||
    value.kind === "" ||
    !isRow(value.messages)
  ) {
    return null;
  }
  const messages: Record<string, PluginMessage> = {};
  for (const [key, message] of Object.entries(value.messages)) {
    const parsed = parseMessage(message);
    if (parsed !== null) {
      messages[key] = parsed;
    }
  }
  return { kind: value.kind, messages };
}

function parseMessage(value: unknown): PluginMessage | null {
  if (!isRow(value) || typeof value.other !== "string") {
    return null;
  }
  const message: PluginMessage = { other: value.other };
  for (const form of pluralForms) {
    const text = value[form];
    if (form !== "other" && typeof text === "string") {
      message[form] = text;
    }
  }
  return message;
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
