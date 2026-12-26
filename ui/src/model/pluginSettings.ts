import type { CommandOutcome } from "../daemon";
import { type Language, type Translate, translator } from "../i18n";
import { read, reply } from "../verbs/call";
import { settingsSet } from "../verbs/catalog";
import { family, text } from "../verbs/declare";
import { detailOrNoDetail, failureDetail } from "./failure";
import type { Reading } from "./listing";
import { whoamiVerb } from "./person";
import { decodeJson, isRow, text as textOf } from "./wire";

export const settingKinds = [
  "text",
  "url",
  "path",
  "number",
  "duration",
  "bool",
  "choice",
  "multi",
  "secret",
] as const;

export type SettingKind = (typeof settingKinds)[number];

export interface SettingChoice {
  value: string;
  label: string;
}

export interface SettingSpec {
  key: string;
  kind: SettingKind;
  label: string;
  group: string;
  help: string;
  default: string;
  choices: SettingChoice[];
  required: boolean;
  restart: boolean;
  advanced: boolean;
  secret: boolean;
}

export interface SettingsSpec {
  plugin: string;
  settings: SettingSpec[];
}

export interface SettingCurrent {
  key: string;
  secret: boolean;
  set: boolean;
  value: string;
}

export interface PluginSettingsPage {
  spec: SettingsSpec;
  current: SettingCurrent[] | null;
  role: string | null;
}

export type ReadonlyCause = "role_unknown" | "role" | "values";

export type ShownValue =
  | { state: "unknown" }
  | { state: "secret"; set: boolean }
  | { state: "value"; value: string };

export type SettingError = "required" | "url" | "number" | "duration" | "choice" | "multi";

export interface FormDrafts {
  values: Record<string, string>;
  cleared: Record<string, boolean>;
}

export interface PendingChange {
  key: string;
  value: string;
  restart: boolean;
  error: SettingError | null;
}

export type SaveResult =
  | { key: string; ok: true; restart: boolean }
  | { key: string; ok: false; detail: string };

const numberPattern = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
const durationPattern = /^[+-]?(0|((\d+\.?\d*|\.\d+)(ns|us|µs|ms|s|m|h))+)$/;

export function isSettingKind(value: string): value is SettingKind {
  return (settingKinds as readonly string[]).includes(value);
}

export function parseSettingsSpec(json: string): SettingsSpec | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.settings)) {
    return null;
  }
  const settings: SettingSpec[] = [];
  for (const item of decoded.settings) {
    const spec = parseSettingSpec(item);
    if (spec === null) {
      return null;
    }
    settings.push(spec);
  }
  return { plugin: textOf(decoded, "plugin"), settings };
}

function parseSettingSpec(value: unknown): SettingSpec | null {
  if (!isRow(value)) {
    return null;
  }
  const key = textOf(value, "key");
  const kind = textOf(value, "kind");
  if (key === "" || !isSettingKind(kind)) {
    return null;
  }
  return {
    key,
    kind,
    label: textOf(value, "label"),
    group: textOf(value, "group"),
    help: textOf(value, "help"),
    default: textOf(value, "default"),
    choices: parseChoices(value.choices),
    required: value.required === true,
    restart: value.restart === true,
    advanced: value.advanced === true,
    secret: value.secret === true,
  };
}

function parseChoices(value: unknown): SettingChoice[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!isRow(item)) {
      return [];
    }
    const choice = textOf(item, "value");
    return choice === "" ? [] : [{ value: choice, label: textOf(item, "label") }];
  });
}

export function parseSettingsCurrent(json: string): SettingCurrent[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.settings)) {
    return null;
  }
  const current: SettingCurrent[] = [];
  for (const item of decoded.settings) {
    if (!isRow(item) || textOf(item, "key") === "") {
      return null;
    }
    current.push({
      key: textOf(item, "key"),
      secret: item.secret === true,
      set: item.set === true,
      value: textOf(item, "value"),
    });
  }
  return current;
}

export function pageSettings(spec: SettingsSpec, keys: readonly string[]): SettingsSpec {
  if (keys.length === 0) {
    return spec;
  }
  const listed = [...new Set(keys)];
  const settings = listed.flatMap((key) => spec.settings.filter((setting) => setting.key === key));
  return { ...spec, settings };
}

export function readonlyCauseOf(
  role: string | null,
  current: SettingCurrent[] | null,
): ReadonlyCause | null {
  if (role === null) {
    return "role_unknown";
  }
  if (role !== "owner") {
    return "role";
  }
  return current === null ? "values" : null;
}

export function shownValueOf(spec: SettingSpec, current: SettingCurrent[] | null): ShownValue {
  if (current === null) {
    return { state: "unknown" };
  }
  const item = current.find((entry) => entry.key === spec.key);
  if (spec.secret) {
    return { state: "secret", set: item?.set === true };
  }
  return { state: "value", value: effectiveValue(spec, item) };
}

const settings = family("settings", { json: true });
const settingsDescribeVerb = settings.read("describe", parseSettingsSpec, {
  params: { plugin: text() },
});
const settingsGetVerb = settings.read("get", parseSettingsCurrent, {
  params: { plugin: text() },
});

export async function loadSettingLabels(
  language: Language,
  plugin: string,
): Promise<readonly string[]> {
  const spec = await read(settingsDescribeVerb, { plugin }, language);
  return spec.ok
    ? spec.value.settings.filter(({ advanced }) => !advanced).map(({ label, key }) => label || key)
    : [];
}

export async function loadPluginSettings(
  language: Language,
  plugin: string,
  keys: readonly string[],
): Promise<Reading<PluginSettingsPage>> {
  const spec = await read(settingsDescribeVerb, { plugin }, language);
  if (!spec.ok) {
    return spec;
  }
  const role = await read(whoamiVerb, {}, language);
  const values = await read(settingsGetVerb, { plugin }, language);
  const scoped = pageSettings(spec.value, keys);
  const roleName = role.ok ? role.value.role : null;
  if (!values.ok) {
    return values.failure.code === "command_refused"
      ? { ok: true, value: { spec: scoped, current: null, role: roleName } }
      : values;
  }
  return { ok: true, value: { spec: scoped, current: values.value, role: roleName } };
}

export function effectiveValue(spec: SettingSpec, current: SettingCurrent | undefined): string {
  if (!spec.secret && current?.set === true) {
    return current.value;
  }
  return spec.default;
}

export function draftsOf(page: PluginSettingsPage): FormDrafts {
  const values: Record<string, string> = {};
  for (const spec of page.spec.settings) {
    const current = page.current?.find((item) => item.key === spec.key);
    values[spec.key] = spec.secret ? "" : effectiveValue(spec, current);
  }
  return { values, cleared: {} };
}

export function followDrafts(
  drafts: FormDrafts,
  reference: FormDrafts,
  next: PluginSettingsPage,
): FormDrafts {
  const fresh = draftsOf(next);
  const values = { ...fresh.values };
  const cleared: Record<string, boolean> = {};
  for (const setting of next.spec.settings) {
    if (sameDraft(setting.key, drafts, reference)) {
      continue;
    }
    values[setting.key] = drafts.values[setting.key] ?? "";
    if (drafts.cleared[setting.key] === true) {
      cleared[setting.key] = true;
    }
  }
  return { values, cleared };
}

function sameDraft(key: string, left: FormDrafts, right: FormDrafts): boolean {
  return (
    (left.values[key] ?? "") === (right.values[key] ?? "") &&
    (left.cleared[key] === true) === (right.cleared[key] === true)
  );
}

export function settingError(spec: SettingSpec, value: string): SettingError | null {
  if (value === "") {
    return spec.required && spec.default === "" ? "required" : null;
  }
  switch (spec.kind) {
    case "url":
      return isHttpUrl(value) ? null : "url";
    case "number":
      return numberPattern.test(value) ? null : "number";
    case "duration":
      return durationPattern.test(value) ? null : "duration";
    case "choice":
      return hasChoice(spec.choices, value) ? null : "choice";
    case "multi":
      return isChoiceList(spec.choices, value) ? null : "multi";
    case "text":
    case "path":
    case "bool":
    case "secret":
      return null;
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.host !== "";
  } catch {
    return false;
  }
}

function hasChoice(choices: readonly SettingChoice[], value: string): boolean {
  return choices.some((choice) => choice.value === value);
}

function isChoiceList(choices: readonly SettingChoice[], value: string): boolean {
  const parts = value.split(",");
  return new Set(parts).size === parts.length && parts.every((part) => hasChoice(choices, part));
}

export function pendingChanges(
  spec: SettingsSpec,
  current: SettingCurrent[] | null,
  drafts: FormDrafts,
): PendingChange[] {
  return spec.settings.flatMap((setting) => {
    const value = pendingValue(
      setting,
      current?.find((item) => item.key === setting.key),
      drafts,
    );
    if (value === null) {
      return [];
    }
    return [
      { key: setting.key, value, restart: setting.restart, error: settingError(setting, value) },
    ];
  });
}

function pendingValue(
  setting: SettingSpec,
  currentValue: SettingCurrent | undefined,
  drafts: FormDrafts,
): string | null {
  const typed = drafts.values[setting.key] ?? "";
  if (setting.secret) {
    if (drafts.cleared[setting.key] === true) {
      return "";
    }
    return typed === "" ? null : typed;
  }
  return typed === effectiveValue(setting, currentValue) ? null : typed;
}

export function toggleChoice(
  value: string,
  choices: readonly SettingChoice[],
  choice: string,
  on: boolean,
): string {
  const picked = new Set(multiValues(value));
  if (on) {
    picked.add(choice);
  } else {
    picked.delete(choice);
  }
  return choices
    .map((item) => item.value)
    .filter((item) => picked.has(item))
    .join(",");
}

export function multiValues(value: string): string[] {
  return value === "" ? [] : value.split(",");
}

export function saveOutcome(
  key: string,
  restart: boolean,
  outcome: CommandOutcome,
  translate: Translate,
): SaveResult {
  if (!outcome.ok) {
    return { key, ok: false, detail: failureDetail(outcome.failure, translate) };
  }
  if (outcome.reply.kind === "refused") {
    return { key, ok: false, detail: detailOrNoDetail(outcome.reply.reason, translate) };
  }
  return { key, ok: true, restart };
}

export async function saveSettings(
  language: Language,
  plugin: string,
  changes: readonly PendingChange[],
): Promise<SaveResult[]> {
  const results: SaveResult[] = [];
  for (const change of changes) {
    const result = saveOutcome(
      change.key,
      change.restart,
      await reply(settingsSet, { plugin, key: change.key, value: change.value }, language),
      translator(language),
    );
    results.push(result);
    if (!result.ok) {
      break;
    }
  }
  return results;
}

export function forgetSentSecrets(
  spec: SettingsSpec,
  drafts: FormDrafts,
  sent: FormDrafts,
): FormDrafts {
  const values = { ...drafts.values };
  const cleared = { ...drafts.cleared };
  for (const setting of spec.settings) {
    if (setting.secret && sameDraft(setting.key, drafts, sent)) {
      values[setting.key] = "";
      delete cleared[setting.key];
    }
  }
  return { values, cleared };
}

export function needsRestart(results: readonly SaveResult[]): boolean {
  return results.some((result) => result.ok && result.restart);
}

export function failedSaves(results: readonly SaveResult[]): { key: string; detail: string }[] {
  return results.flatMap((result) =>
    result.ok ? [] : [{ key: result.key, detail: result.detail }],
  );
}

export function groupsOf(settings: readonly SettingSpec[]): string[] {
  return [...new Set(settings.map((setting) => setting.group))];
}
