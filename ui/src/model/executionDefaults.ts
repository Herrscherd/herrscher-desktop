import type { Language } from "../i18n";
import { callOf, read, type VerbCall } from "../verbs/call";
import { approveDefaultsWrite } from "../verbs/catalog";
import { family } from "../verbs/declare";
import { parseCapInput } from "./format";
import type { Reading } from "./listing";
import { type SessionMode, sessionModeOf } from "./sessionMode";
import { decodeJson, isRow } from "./wire";

export const quickModes = ["plan", "accept-edits", "auto"] as const;
export type QuickMode = (typeof quickModes)[number];

export type DefaultModeChoice =
  | { kind: "quick"; mode: QuickMode }
  | { kind: "stored"; mode: string; known: SessionMode | null };

export function defaultModeChoices(stored: string): DefaultModeChoice[] {
  const quick = quickModes.map((mode): DefaultModeChoice => ({ kind: "quick", mode }));
  if (stored === "" || quickModes.some((mode) => mode === stored)) {
    return quick;
  }
  return [...quick, { kind: "stored", mode: stored, known: sessionModeOf(stored) }];
}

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

const approveDefaultsReadVerb = family("approve").read("defaults", parseExecutionDefaults, {
  json: true,
});

export function loadExecutionDefaults(language: Language): Promise<Reading<ExecutionDefaults>> {
  return read(approveDefaultsReadVerb, {}, language);
}

export function executionDefaultsWriteCall(change: ExecutionDefaultsChange): VerbCall {
  return callOf(approveDefaultsWrite, {
    wait: change.wait,
    mode: change.mode,
    "session-cost": change.sessionCost,
    "day-cost": change.dayCost,
    subagents: change.subagents === undefined ? undefined : switchWord(change.subagents),
    subscriptions:
      change.subscriptions === undefined ? undefined : switchWord(change.subscriptions),
  });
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

export function durationChoices(
  presets: readonly string[],
  { current, min, max }: { current: string; min: string; max: string },
): string[] {
  const low = durationSeconds(min);
  const high = durationSeconds(max);
  return [...new Set([...presets, current])]
    .filter(
      (choice) =>
        choice === current || (durationSeconds(choice) >= low && durationSeconds(choice) <= high),
    )
    .sort((left, right) => durationSeconds(left) - durationSeconds(right));
}

export function waitOptions({ wait, waitMin, waitMax }: ExecutionDefaults): string[] {
  return durationChoices([...approvalWaitPresets, waitMax], {
    current: wait,
    min: waitMin,
    max: waitMax,
  });
}

export function costFromDraft(draft: string, max: number): number | null {
  const cost = parseCapInput(draft);
  return cost !== null && cost <= max ? cost : null;
}
