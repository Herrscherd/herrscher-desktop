import type { MessageKey, MessageParams } from "../i18n";
import type { EventFrame, TurnOutcome, TurnSummary } from "./eventFrame";
import { type Notice, noticeLook } from "./health";
import type { Approval } from "./overview";
import { startOfDay } from "./time";

interface Noted {
  key: string;
  at: number;
  session: string | null;
}

interface InSession extends Noted {
  session: string;
}

export interface ApprovalRequested extends InSession {
  kind: "approval";
  approvalId: string;
  tool: string;
  subject: string;
}

export interface ChecksRed extends InSession {
  kind: "checksRed";
  number: string;
  check: string;
  failed: number | null;
  total: number | null;
}

export interface TurnFinished extends InSession {
  kind: "turnFinished";
  failed: boolean;
  summary: TurnSummary | null;
}

export interface PullRequestMerged extends InSession {
  kind: "pullRequestMerged";
  number: string;
  title: string;
}

export interface ProcessKilled extends InSession {
  kind: "processKilled";
  command: string;
  host: string;
  limitBytes: number | null;
}

export interface SkillPending extends Noted {
  kind: "skillPending";
  skill: string;
}

export const noticeEvents = [
  "approval",
  "turn",
  "failure",
  "pullRequest",
  "host",
  "quota",
  "skill",
] as const;

export type NoticeEvent = (typeof noticeEvents)[number];

export type AlertTone = "info" | "warn" | "err";

export interface Alert extends Noted {
  kind: "alert";
  event: NoticeEvent;
  title: MessageKey;
  detail: MessageKey;
  params: MessageParams;
  tone: AlertTone;
}

export type Notification =
  | ApprovalRequested
  | ChecksRed
  | TurnFinished
  | PullRequestMerged
  | ProcessKilled
  | SkillPending
  | Alert;

const eventOfKind: Record<Exclude<Notification["kind"], "alert" | "turnFinished">, NoticeEvent> = {
  approval: "approval",
  checksRed: "failure",
  pullRequestMerged: "pullRequest",
  processKilled: "host",
  skillPending: "skill",
};

export function eventOf(item: Notification): NoticeEvent {
  switch (item.kind) {
    case "alert":
      return item.event;
    case "turnFinished":
      return item.failed ? "failure" : "turn";
    default:
      return eventOfKind[item.kind];
  }
}

const audibleEvents: ReadonlySet<NoticeEvent> = new Set(["approval", "failure"]);

export function isAudible(item: Notification): boolean {
  return audibleEvents.has(eventOf(item));
}

export function testNotification(at: number): Alert {
  return {
    kind: "alert",
    key: `test:${at}`,
    session: null,
    at,
    event: "approval",
    title: "notices.test.title",
    detail: "notices.test.detail",
    params: {},
    tone: "info",
  };
}

export interface ToastEntry {
  item: Notification;
  shownAt: number;
}

export const toastLifetimeMilliseconds = 6000;

const noticeCodes = {
  pullRequestMerged: 62,
  providerDown: 106,
  fallbackDown: 107,
  hostOffline: 125,
  quotaLow: 126,
  skillPending: 127,
  checksRed: 128,
  memoryCeiling: 131,
  memoryCeilingLimit: 132,
} as const;

function argOf(notice: Notice, name: string): string {
  return notice.args.find((arg) => arg.name === name)?.value ?? "";
}

const wholeNumber = /^\d+$/;

function countOf(notice: Notice, name: string): number | null {
  const value = argOf(notice, name);
  return wholeNumber.test(value) ? Number(value) : null;
}

interface NoticeFrame {
  session: string;
  seq: string;
  notice: Notice;
}

export function sessionNotificationOf(frame: EventFrame, at: number): Notification | null {
  if (frame.t === "reply") {
    return turnFinishedOf(frame, at);
  }
  if (frame.t !== "notice" || frame.notice === null) {
    return null;
  }
  return noticeNotificationOf(frame.session, String(frame.seq), frame.notice, at);
}

export function noticeNotificationOf(
  session: string,
  seq: string,
  notice: Notice,
  at: number,
): Notification | null {
  switch (notice.code) {
    case noticeCodes.pullRequestMerged:
      return pullRequestMergedOf({ session, seq, notice }, at);
    case noticeCodes.memoryCeiling:
    case noticeCodes.memoryCeilingLimit:
      return processKilledOf({ session, seq, notice }, at);
    case noticeCodes.providerDown:
      return providerAlertOf({ session, seq, notice }, "notifications.fleet.vendorDown", at);
    case noticeCodes.fallbackDown:
      return providerAlertOf({ session, seq, notice }, "notifications.fleet.fallbackDown", at);
    case noticeCodes.checksRed:
      return checksRedOf(notice, `sessionNotice:${session}:${seq}`, at);
    default:
      return null;
  }
}

export function pastTurnOf(session: string, at: number, summary: TurnSummary): TurnFinished {
  return {
    kind: "turnFinished",
    key: `turnFinished:${session}:past:${at}`,
    session,
    at,
    failed: false,
    summary,
  };
}

const sameAnnouncementWindow = 5_000;

export function sameAnnouncement(left: Notification, right: Notification): boolean {
  return (
    Math.abs(left.at - right.at) <= sameAnnouncementWindow && contentOf(left) === contentOf(right)
  );
}

function contentOf(item: Notification): string {
  return item.kind === "turnFinished"
    ? JSON.stringify([item.kind, item.session, item.summary])
    : JSON.stringify({ ...item, key: "", at: 0 });
}

function turnFinishedOf(
  reply: Extract<EventFrame, { t: "reply" }>,
  at: number,
): TurnFinished | null {
  if (!reply.done || !endsATurn(reply.outcome)) {
    return null;
  }
  return {
    kind: "turnFinished",
    key: `turnFinished:${reply.session}:${reply.seq}`,
    session: reply.session,
    at,
    failed: reply.outcome === "failed",
    summary: reply.summary,
  };
}

function endsATurn(outcome: TurnOutcome | null): boolean {
  return outcome !== "interrupted";
}

function pullRequestMergedOf(
  { session, notice }: NoticeFrame,
  at: number,
): PullRequestMerged | null {
  const number = argOf(notice, "Number");
  if (number === "") {
    return null;
  }
  return {
    kind: "pullRequestMerged",
    key: `pullRequestMerged:${session}:${number}`,
    session,
    at,
    number,
    title: argOf(notice, "Title"),
  };
}

function processKilledOf({ session, seq, notice }: NoticeFrame, at: number): ProcessKilled {
  return {
    kind: "processKilled",
    key: `processKilled:${session}:${seq}`,
    session,
    at,
    command: argOf(notice, "Command"),
    host: argOf(notice, "Host"),
    limitBytes: countOf(notice, "Limit"),
  };
}

function providerAlertOf(
  { session, seq, notice }: NoticeFrame,
  title: MessageKey,
  at: number,
): Alert {
  const look = noticeLook(notice);
  return {
    kind: "alert",
    key: `sessionNotice:${session}:${seq}`,
    session,
    at,
    event: "quota",
    title,
    detail: look.key,
    params: look.params,
    tone: "err",
  };
}

export function approvalNotifications(
  approvals: readonly Approval[],
  readAt: number,
): ApprovalRequested[] {
  return approvals.map((approval) => ({
    kind: "approval",
    key: `approval:${approval.id}`,
    session: approval.session,
    at: readAt - approval.ageMs,
    approvalId: approval.id,
    tool: approval.tool,
    subject: approval.subject,
  }));
}

export function fleetNotificationOf(frame: EventFrame, at: number): Notification | null {
  if (frame.t !== "notice" || frame.session !== "" || frame.notice === null) {
    return null;
  }
  return fleetNoticeNotificationOf(String(frame.seq), frame.notice, at);
}

export function fleetNoticeNotificationOf(
  seq: string,
  notice: Notice,
  at: number,
): Notification | null {
  const key = fleetKeyOf(seq, notice);
  switch (notice.code) {
    case noticeCodes.hostOffline:
      return fleetAlert(notice, key, at, {
        event: "host",
        title: "notifications.fleet.hostOffline",
        tone: "err",
      });
    case noticeCodes.quotaLow:
      return fleetAlert(notice, key, at, {
        event: "quota",
        title: "notifications.fleet.quotaLow",
        tone: "warn",
      });
    case noticeCodes.skillPending:
      return skillPendingOf(notice, key, at);
    case noticeCodes.checksRed:
      return checksRedOf(notice, key, at);
    default:
      return null;
  }
}

function fleetAlert(
  notice: Notice,
  key: string,
  at: number,
  about: Pick<Alert, "event" | "title" | "tone">,
): Alert {
  const look = noticeLook(notice);
  return {
    kind: "alert",
    key,
    session: null,
    at,
    detail: look.key,
    params: look.params,
    ...about,
  };
}

function skillPendingOf(notice: Notice, key: string, at: number): Notification {
  const skill = argOf(notice, "Key");
  if (skill === "") {
    return fleetAlert(notice, key, at, {
      event: "skill",
      title: "notifications.fleet.skillPending",
      tone: "warn",
    });
  }
  return {
    kind: "skillPending",
    key,
    session: null,
    at,
    skill,
  };
}

function checksRedOf(notice: Notice, key: string, at: number): Notification {
  const session = argOf(notice, "Name");
  const number = argOf(notice, "Number");
  if (session === "" || number === "") {
    return fleetAlert(notice, key, at, {
      event: "failure",
      title: "notifications.checksRed",
      tone: "err",
    });
  }
  return {
    kind: "checksRed",
    key,
    session,
    at,
    number,
    check: argOf(notice, "Check"),
    failed: countOf(notice, "Failed"),
    total: countOf(notice, "Total"),
  };
}

function fleetKeyOf(seq: string, notice: Notice): string {
  const values = notice.args.map((arg) => arg.value).join("|");
  return `fleet:${seq}:${notice.code}:${values}`;
}

export const receivedLimit = 50;

export function appendNotification(
  received: readonly Notification[],
  item: Notification,
): Notification[] {
  if (received.some((candidate) => candidate.key === item.key)) {
    return [...received];
  }
  return [...received, item].slice(-receivedLimit);
}

export function feedOf<T extends { key: string; at: number }>(items: readonly T[]): T[] {
  const unique = new Map<string, T>();
  for (const item of items) {
    if (!unique.has(item.key)) {
      unique.set(item.key, item);
    }
  }
  return [...unique.values()].sort((left, right) => right.at - left.at);
}

export const notificationFilters = ["all", "actionable", "failures", "pullRequests"] as const;

export type NotificationFilter = (typeof notificationFilters)[number];

function isActionable(item: Notification): boolean {
  return item.kind === "approval" || item.kind === "checksRed" || item.kind === "skillPending";
}

function isFailure(item: Notification): boolean {
  return (
    eventOf(item) === "failure" ||
    item.kind === "processKilled" ||
    (item.kind === "alert" && item.tone === "err")
  );
}

function isAboutPullRequest(item: Notification): boolean {
  return item.kind === "checksRed" || item.kind === "pullRequestMerged";
}

const keeps: Record<NotificationFilter, (item: Notification) => boolean> = {
  all: () => true,
  actionable: isActionable,
  failures: isFailure,
  pullRequests: isAboutPullRequest,
};

export function filteredNotifications(
  items: readonly Notification[],
  filter: NotificationFilter,
): Notification[] {
  return items.filter(keeps[filter]);
}

export type NotificationAge = "now" | "today" | "older";

export interface NotificationGroup {
  age: NotificationAge;
  items: Notification[];
}

export const recentMilliseconds = 60 * 60 * 1000;

export function isRecent(at: number, now: number): boolean {
  return now - at < recentMilliseconds;
}

export function ageOf(item: Notification, now: number): NotificationAge {
  if (item.kind === "approval" || isRecent(item.at, now)) {
    return "now";
  }
  return item.at >= startOfDay(new Date(now)) ? "today" : "older";
}

const ages: readonly NotificationAge[] = ["now", "today", "older"];

export function groupedByAge(items: readonly Notification[], now: number): NotificationGroup[] {
  return ages
    .map((age) => ({ age, items: items.filter((item) => ageOf(item, now) === age) }))
    .filter((group) => group.items.length > 0);
}

export function unreadCount(items: readonly { key: string }[], read: ReadonlySet<string>): number {
  return items.filter((item) => !read.has(item.key)).length;
}

export function markRead(read: ReadonlySet<string>, keys: readonly string[]): Set<string> {
  return new Set([...read, ...keys]);
}

export function markAllRead(
  read: ReadonlySet<string>,
  items: readonly { key: string }[],
): Set<string> {
  return markRead(
    read,
    items.map((item) => item.key),
  );
}

export const announcedLimit = 500;

export function announcePending<T extends { key: string }>(
  announced: Set<string>,
  items: readonly T[],
): T[] {
  const fresh = items.filter((item) => !announced.has(item.key));
  for (const item of fresh) {
    announced.add(item.key);
  }
  forgetOldest(announced, announcedLimit);
  return fresh;
}

function forgetOldest(keys: Set<string>, limit: number) {
  for (const key of keys) {
    if (keys.size <= limit) {
      return;
    }
    keys.delete(key);
  }
}

export function liveToasts(toasts: readonly ToastEntry[], now: number): ToastEntry[] {
  return toasts.filter((toast) => now - toast.shownAt < toastLifetimeMilliseconds);
}

export function enqueueToast(
  toasts: readonly ToastEntry[],
  item: Notification,
  now: number,
): ToastEntry[] {
  const live = liveToasts(toasts, now);
  if (live.some((toast) => toast.item.key === item.key)) {
    return live;
  }
  return [...live, { item, shownAt: now }];
}

export function dismissToast(toasts: readonly ToastEntry[], key: string): ToastEntry[] {
  return toasts.filter((toast) => toast.item.key !== key);
}

export function visibleToast(toasts: readonly ToastEntry[], now: number): ToastEntry | null {
  return liveToasts(toasts, now).at(-1) ?? null;
}
