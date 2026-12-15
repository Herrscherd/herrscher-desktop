import type { Language } from "../i18n";
import { type Reading, reading } from "./listing";
import { decodeJson, isRow } from "./wire";

export const approvalModeChoices = [
  "ask",
  "accept-edits",
  "plan",
  "auto",
  "bypass",
  "strict",
  "smart",
] as const;

const approvalWaitPresets = ["1m0s", "2m0s", "5m0s", "10m0s", "15m0s", "30m0s", "1h0m0s"] as const;

const durationPattern = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/;

export interface ExecutionDefaults {
  wait: string;
  waitMin: string;
  waitMax: string;
  mode: string;
  sessionCost: number;
  sessionCostMax: number;
  dayCost: number;
  dayCostMax: number;
  subagents: boolean;
  subscriptions: boolean;
}

export interface ExecutionDefaultsChange {
  wait?: string;
  mode?: string;
  sessionCost?: number;
  dayCost?: number;
  subagents?: boolean;
  subscriptions?: boolean;
}

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function parseExecutionDefaults(text: string): ExecutionDefaults | null {
  const decoded = decodeJson(text);
  if (!isRow(decoded)) {
    return null;
  }
  const {
    wait,
    mode,
    session_cost: sessionCost,
    day_cost: dayCost,
    subagents,
    subscriptions,
    wait_min: waitMin,
    wait_max: waitMax,
    session_cost_max: sessionCostMax,
    day_cost_max: dayCostMax,
  } = decoded;
  if (
    typeof wait !== "string" ||
    typeof mode !== "string" ||
    typeof waitMin !== "string" ||
    typeof waitMax !== "string" ||
    typeof subagents !== "boolean" ||
    typeof subscriptions !== "boolean" ||
    !isAmount(sessionCost) ||
    !isAmount(sessionCostMax) ||
    !isAmount(dayCost) ||
    !isAmount(dayCostMax)
  ) {
    return null;
  }
  return {
    wait,
    waitMin,
    waitMax,
    mode,
    sessionCost,
    sessionCostMax,
    dayCost,
    dayCostMax,
    subagents,
    subscriptions,
  };
}

export function loadExecutionDefaults(language: Language): Promise<Reading<ExecutionDefaults>> {
  return reading(
    ["approve", "defaults", "--json"],
    language,
    parseExecutionDefaults,
    "approve defaults",
  );
}

export function executionDefaultsWriteArgv(change: ExecutionDefaultsChange): string[] {
  const argv = ["approve", "defaults"];
  if (change.wait !== undefined) {
    argv.push(`--wait=${change.wait}`);
  }
  if (change.mode !== undefined) {
    argv.push(`--mode=${change.mode}`);
  }
  if (change.sessionCost !== undefined) {
    argv.push(`--session-cost=${change.sessionCost}`);
  }
  if (change.dayCost !== undefined) {
    argv.push(`--day-cost=${change.dayCost}`);
  }
  if (change.subagents !== undefined) {
    argv.push(`--subagents=${switchWord(change.subagents)}`);
  }
  if (change.subscriptions !== undefined) {
    argv.push(`--subscriptions=${switchWord(change.subscriptions)}`);
  }
  return argv;
}

function switchWord(on: boolean): "on" | "off" {
  return on ? "on" : "off";
}

export function durationSeconds(text: string): number {
  const match = durationPattern.exec(text);
  if (text === "" || match === null) {
    return Number.NaN;
  }
  const [, hours = "0", minutes = "0", seconds = "0"] = match;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

export function waitOptions(defaults: ExecutionDefaults): string[] {
  const low = durationSeconds(defaults.waitMin);
  const high = durationSeconds(defaults.waitMax);
  const candidates = [...new Set([...approvalWaitPresets, defaults.waitMax, defaults.wait])];
  return candidates
    .filter(
      (wait) =>
        wait === defaults.wait || (durationSeconds(wait) >= low && durationSeconds(wait) <= high),
    )
    .sort((left, right) => durationSeconds(left) - durationSeconds(right));
}

export function waitLabel(wait: string): string {
  return wait.replace(/h0m0s$/, "h").replace(/m0s$/, "m");
}

export function costFromDraft(draft: string, max: number): number | null {
  const trimmed = draft.trim();
  if (trimmed === "") {
    return null;
  }
  const cost = Number(trimmed);
  return Number.isFinite(cost) && cost >= 0 && cost <= max ? cost : null;
}
