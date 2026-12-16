import type { CommandOutcome, Failure } from "../daemon";
import type { Translate } from "../i18n";
import { detailOrNoDetail, failureDetail, failureLead } from "./failure";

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

export function faultDetail(fault: SignalFault, translate: Translate): string | undefined {
  return fault.kind === "failed" && fault.failure.code !== "reply_unreadable"
    ? failureDetail(fault.failure, translate)
    : undefined;
}

export function faultReason(fault: SignalFault, translate: Translate): string {
  return fault.kind === "refused"
    ? detailOrNoDetail(fault.reason, translate)
    : failureLead(fault.failure, translate);
}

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
