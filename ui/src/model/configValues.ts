import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, reply } from "../verbs/call";
import { configSet, configUnset } from "../verbs/catalog";
import { family, text, verbatim } from "../verbs/declare";
import type { Reading } from "./listing";
import { readingOutcome } from "./listing";
import { decodeJson } from "./wire";

export const noSuchKeyReason = "config: no such key";

export const configGetVerb = family("config").read("get", verbatim, { params: { key: text() } });

export type ConfigValue = string | number | boolean | null;

export type ConfigValues = Readonly<Record<string, ConfigValue>>;

interface DecodedValue {
  value: ConfigValue;
}

function parseConfigValue(json: string): DecodedValue | null {
  const decoded = decodeJson(json);
  if (
    decoded === null ||
    typeof decoded === "string" ||
    typeof decoded === "number" ||
    typeof decoded === "boolean"
  ) {
    return { value: decoded };
  }
  return null;
}

async function loadConfigValue(key: string, language: Language): Promise<Reading<DecodedValue>> {
  const outcome = await reply(configGetVerb, { key }, language);
  if (
    outcome.ok &&
    outcome.reply.kind === "refused" &&
    outcome.reply.reason.startsWith(noSuchKeyReason)
  ) {
    return { ok: true, value: { value: null } };
  }
  return readingOutcome(outcome, parseConfigValue, key);
}

export async function loadConfigValues(
  keys: readonly string[],
  language: Language,
): Promise<Reading<ConfigValues>> {
  const readings = await Promise.all(keys.map((key) => loadConfigValue(key, language)));
  const values: Record<string, ConfigValue> = {};
  for (const [index, reading] of readings.entries()) {
    if (!reading.ok) {
      return reading;
    }
    values[keys[index] ?? ""] = reading.value.value;
  }
  return { ok: true, value: values };
}

export function setConfigValue(
  key: string,
  value: number | boolean,
  language: Language,
): Promise<Failure | null> {
  return act(configSet, { key, value: String(value) }, language);
}

export function unsetConfigValue(key: string, language: Language): Promise<Failure | null> {
  return act(configUnset, { key }, language);
}

export function flagValue(values: ConfigValues, key: string, fallback: boolean): boolean {
  const value = values[key];
  return typeof value === "boolean" ? value : fallback;
}

export function amountValue(values: ConfigValues, key: string): number | null {
  const value = values[key];
  return typeof value === "number" ? value : null;
}

export interface AmountBounds {
  min: number;
  max: number;
}

export type AmountEdit =
  | { kind: "unchanged" }
  | { kind: "cleared" }
  | { kind: "refused" }
  | { kind: "changed"; amount: number };

export function amountEdit(typed: string, saved: number | null, bounds: AmountBounds): AmountEdit {
  const word = typed.trim();
  if (word === (saved?.toString() ?? "")) {
    return { kind: "unchanged" };
  }
  if (word === "") {
    return { kind: "cleared" };
  }
  const amount = parseBoundedAmount(word, bounds);
  return amount === null ? { kind: "refused" } : { kind: "changed", amount };
}

export function parseBoundedAmount(typed: string, bounds: AmountBounds): number | null {
  const word = typed.trim();
  if (!/^\d+$/.test(word)) {
    return null;
  }
  const amount = Number(word);
  return amount >= bounds.min && amount <= bounds.max ? amount : null;
}
