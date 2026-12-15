import type { CommandOutcome, Failure } from "../daemon";

export type SignalName =
  | "health"
  | "overview"
  | "approvals"
  | "sessionInfo"
  | "usage"
  | "hosts"
  | "schedules"
  | "projects";

export type SignalFault =
  | { kind: "refused"; reason: string }
  | { kind: "failed"; failure: Failure };

export type SignalReading<T> = { ok: true; value: T } | { ok: false; fault: SignalFault };

export function readSignal<T>(
  outcome: CommandOutcome,
  parse: (text: string) => T | null,
  signal: SignalName,
): SignalReading<T> {
  if (!outcome.ok) {
    return { ok: false, fault: { kind: "failed", failure: outcome.failure } };
  }
  if (outcome.reply.kind === "refused") {
    return { ok: false, fault: { kind: "refused", reason: outcome.reply.reason } };
  }
  const value = parse(outcome.reply.text);
  if (value === null) {
    return {
      ok: false,
      fault: { kind: "failed", failure: { code: "reply_unreadable", detail: signal } },
    };
  }
  return { ok: true, value };
}

export const signalNames: readonly SignalName[] = [
  "health",
  "overview",
  "approvals",
  "sessionInfo",
  "usage",
  "hosts",
  "schedules",
  "projects",
];
