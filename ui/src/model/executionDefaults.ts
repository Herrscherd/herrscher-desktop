import type { Language } from "../i18n";
import { reading, type Reading } from "./listing";
import { decodeJson, isRow } from "./wire";

export const approvalWaitChoices = ["1m0s", "5m0s", "15m0s", "30m0s", "1h0m0s"] as const;

export const approvalModeChoices = ["ask", "accept-edits", "plan", "auto", "bypass", "strict", "smart"] as const;

export interface ExecutionDefaults {
  wait: string;
  mode: string;
  sessionCost: number;
}

export interface ExecutionDefaultsChange {
  wait?: string;
  mode?: string;
  sessionCost?: number;
}

export function parseExecutionDefaults(text: string): ExecutionDefaults | null {
  const decoded = decodeJson(text);
  if (!isRow(decoded)) {
    return null;
  }
  const { wait, mode, session_cost: sessionCost } = decoded;
  if (
    typeof wait !== "string" ||
    typeof mode !== "string" ||
    typeof sessionCost !== "number" ||
    !Number.isFinite(sessionCost) ||
    sessionCost < 0
  ) {
    return null;
  }
  return { wait, mode, sessionCost };
}

export function loadExecutionDefaults(language: Language): Promise<Reading<ExecutionDefaults>> {
  return reading(["approve", "defaults", "--json"], language, parseExecutionDefaults, "approve defaults");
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
  return argv;
}

export function waitOptions(current: string): string[] {
  return approvalWaitChoices.includes(current as (typeof approvalWaitChoices)[number])
    ? [...approvalWaitChoices]
    : [current, ...approvalWaitChoices];
}

export function waitLabel(wait: string): string {
  return wait.replace(/h0m0s$/, "h").replace(/m0s$/, "m");
}
