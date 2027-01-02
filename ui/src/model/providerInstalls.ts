import type { Language } from "../i18n";
import { type PluginCall, pluginCall, pluginRead } from "../verbs/call";
import { type DaemonVerb, verbAt } from "./commands";
import { oneOf } from "./health";
import type { Reading } from "./listing";
import { decodeRows, parseAll, type Row, text } from "./wire";

const providerPaths = {
  installs: ["provider", "installs"],
  install: ["provider", "install"],
  login: ["provider", "login"],
} as const;

export type ProviderCapability = keyof typeof providerPaths;

const installStates = ["running", "done", "failed"] as const;
export type InstallState = (typeof installStates)[number];

export interface InstallLine {
  text: string;
  ok: boolean;
}

export interface ProviderInstall {
  provider: string;
  state: InstallState;
  command: string;
  percent: number | null;
  lines: InstallLine[];
}

const okTone = "ok";

function lineOf(row: Row): InstallLine | null {
  return typeof row.text === "string" ? { text: row.text, ok: text(row, "tone") === okTone } : null;
}

function percentOf(value: unknown): number | null {
  return typeof value === "number" && value >= 0 && value <= 100 ? value : null;
}

function installOf(row: Row): ProviderInstall | null {
  const provider = text(row, "provider");
  const state = oneOf(text(row, "state"), installStates);
  const lines = row.lines === undefined ? [] : parseAll(row.lines, lineOf);
  return provider === "" || state === null || lines === null
    ? null
    : { provider, state, command: text(row, "command"), percent: percentOf(row.percent), lines };
}

export function parseProviderInstalls(json: string): ProviderInstall[] | null {
  return decodeRows(json, installOf);
}

export function runningInstalls(installs: readonly ProviderInstall[]): string[] {
  return installs
    .filter((install) => install.state === "running")
    .map((install) => install.provider);
}

export function someInstallEnded(before: readonly string[], now: readonly string[]): boolean {
  return before.some((provider) => !now.includes(provider));
}

export function announcedProviderVerbs(
  verbs: readonly DaemonVerb[],
): ReadonlySet<ProviderCapability> {
  const capabilities = Object.keys(providerPaths) as ProviderCapability[];
  return new Set(
    capabilities.filter((capability) => verbAt(verbs, providerPaths[capability]) !== null),
  );
}

export function loadProviderInstalls(language: Language): Promise<Reading<ProviderInstall[]>> {
  return pluginRead(pluginCall(providerPaths.installs, {}, true), language, parseProviderInstalls);
}

export function providerInstallCall(name: string): PluginCall {
  return pluginCall(providerPaths.install, { name }, false);
}

export function providerLoginCall(name: string): PluginCall {
  return pluginCall(providerPaths.login, { name }, false);
}
