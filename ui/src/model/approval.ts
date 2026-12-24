import type { CommandOutcome } from "../daemon";
import { argvOf } from "../verbs/argv";
import { family, flag, text } from "../verbs/declare";
import type { ApprovalRisk } from "./eventFrame";
import type { Approval } from "./overview";
import { decodeJson, isRow } from "./wire";

const approveFamily = family("approve");
const allowVerb = approveFamily.act("allow", {
  params: { id: text(), session: flag(), always: flag() },
});
const denyVerb = approveFamily.act("deny", { params: { id: text(), reason: text() } });
const grantedVerb = approveFamily.read("granted", parseGrantedToday, { json: true });

export const approvalWaitMs = 5 * 60_000;
export const refusalReasonMaxLength = 200;

export type ApprovalScope = "once" | "session" | "always" | "deny";

export interface ApprovalDetail {
  deadline: number | null;
  risk: ApprovalRisk | null;
}

export type ApprovalDetails = Readonly<Record<string, ApprovalDetail>>;

export function withApprovalDeadline(
  details: ApprovalDetails,
  id: string | null,
  deadlineText: string | null,
): ApprovalDetails {
  if (id === null || deadlineText === null) {
    return details;
  }
  const deadline = Date.parse(deadlineText);
  if (Number.isNaN(deadline)) {
    return details;
  }
  return { ...details, [id]: { deadline, risk: details[id]?.risk ?? null } };
}

export function withApprovalRisk(
  details: ApprovalDetails,
  id: string | null,
  risk: ApprovalRisk | null,
): ApprovalDetails {
  if (id === null || risk === null) {
    return details;
  }
  return { ...details, [id]: { deadline: details[id]?.deadline ?? null, risk } };
}

export function withoutApproval(details: ApprovalDetails, id: string | null): ApprovalDetails {
  if (id === null || !(id in details)) {
    return details;
  }
  const { [id]: _answered, ...rest } = details;
  return rest;
}

export function withoutVanished(
  details: ApprovalDetails,
  previous: readonly Approval[],
  current: readonly Approval[],
): ApprovalDetails {
  const listed = new Set(current.map((approval) => approval.id));
  const wasListed = new Set(previous.map((approval) => approval.id));
  const kept = Object.entries(details).filter(([id]) => listed.has(id) || !wasListed.has(id));
  return kept.length === Object.keys(details).length ? details : Object.fromEntries(kept);
}

export function approvalRemainingMs(
  approval: Approval,
  readAt: number,
  detail: ApprovalDetail | undefined,
  now: number,
  daemonNow: number | null,
): number {
  if (detail?.deadline != null && daemonNow !== null) {
    return Math.max(0, detail.deadline - daemonNow);
  }
  return Math.max(0, readAt + Math.max(0, approvalWaitMs - approval.ageMs) - now);
}

export function oldestWaitStart(approvals: readonly Approval[], readAt: number): number | null {
  return approvals.reduce<number | null>((oldest, approval) => {
    const start = readAt - approval.ageMs;
    return oldest === null ? start : Math.min(oldest, start);
  }, null);
}

export function approvalAnswerArgv(id: string, scope: ApprovalScope, reason: string): string[] {
  switch (scope) {
    case "once":
      return argvOf(allowVerb, { id });
    case "session":
      return argvOf(allowVerb, { id, session: true });
    case "always":
      return argvOf(allowVerb, { id, always: true });
    case "deny":
      return denyArgv(id, reason);
  }
}

export function grantedArgv(): string[] {
  return argvOf(grantedVerb, {});
}

export function parseGrantedToday(json: string): number | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const granted = decoded.granted;
  return typeof granted === "number" && Number.isInteger(granted) && granted >= 0 ? granted : null;
}

export function grantedTodayOf(outcome: CommandOutcome): number | null {
  return outcome.ok && outcome.reply.kind !== "refused"
    ? parseGrantedToday(outcome.reply.text)
    : null;
}

function denyArgv(id: string, reason: string): string[] {
  const normalized = capRunes(collapseWhitespace(reason), refusalReasonMaxLength);
  return argvOf(denyVerb, { id, reason: normalized === "" ? undefined : normalized });
}

function collapseWhitespace(text: string): string {
  return text
    .split(/\s+/)
    .filter((part) => part !== "")
    .join(" ");
}

function capRunes(text: string, maxRunes: number): string {
  return [...text].slice(0, maxRunes).join("");
}
