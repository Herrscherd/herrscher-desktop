import type { CommandOutcome } from "../daemon";
import { callOf, type VerbCall } from "../verbs/call";
import { approveAllow, approveDeny } from "../verbs/catalog";
import { family, verbatim } from "../verbs/declare";
import type { ApprovalRisk } from "./eventFrame";
import type { BadgeKind } from "./groups";
import type { Approval, OverviewState } from "./overview";
import type { Session } from "./sessions";
import { subagentTree } from "./subagents";
import { decodeJson, isRow } from "./wire";

export const approvalWaitMs = 5 * 60_000;
export const refusalReasonMaxLength = 200;

export type ApprovalScope = "once" | "session" | "always" | "deny";

export interface ApprovalDetail {
  deadline: number | null;
  risk: ApprovalRisk | null;
}

export type ApprovalDetails = Readonly<Record<string, ApprovalDetail>>;

export function approvalFrom(
  approvals: readonly Approval[],
  sessions: Session[],
  name: string,
): Approval | null {
  const own = approvals.find((approval) => approval.session === name);
  if (own !== undefined || approvals.length === 0) {
    return own ?? null;
  }
  const below = new Set(subagentTree(sessions, name).map((row) => row.session.name));
  return approvals.find((approval) => below.has(approval.session)) ?? null;
}

export function isWaitingForApproval(
  approvals: readonly Approval[],
  sessions: Session[],
  name: string,
  overview: OverviewState | null,
): boolean {
  const approval = approvalFrom(approvals, sessions, name);
  return approval !== null && (approval.session === name || overview !== "working");
}

export function unshownRequesterOf(
  approvals: readonly Approval[],
  sessions: Session[],
  name: string,
  shown: BadgeKind,
): string | null {
  const requester = approvalFrom(approvals, sessions, name)?.session ?? name;
  return shown === "awaiting" || requester === name ? null : requester;
}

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

const approveGrantedVerb = family("approve").read("granted", verbatim, { json: true });

export function approvalAnswerCall(id: string, scope: ApprovalScope, reason: string): VerbCall {
  switch (scope) {
    case "once":
      return callOf(approveAllow, { id });
    case "session":
      return callOf(approveAllow, { id, session: true });
    case "always":
      return callOf(approveAllow, { id, always: true });
    case "deny":
      return denyCall(id, reason);
  }
}

export function grantedCall(): VerbCall {
  return callOf(approveGrantedVerb, {});
}

export interface GrantedToday {
  total: number;
  remote: number | null;
}

function wholeCount(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

export function parseGrantedToday(json: string): GrantedToday | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const total = wholeCount(decoded.granted);
  return total === null ? null : { total, remote: wholeCount(decoded.remote) };
}

export function grantedTodayOf(outcome: CommandOutcome): GrantedToday | null {
  return outcome.ok && outcome.reply.kind !== "refused"
    ? parseGrantedToday(outcome.reply.text)
    : null;
}

function denyCall(id: string, reason: string): VerbCall {
  const normalized = capRunes(collapseWhitespace(reason), refusalReasonMaxLength);
  return callOf(approveDeny, { id, reason: normalized === "" ? undefined : normalized });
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
