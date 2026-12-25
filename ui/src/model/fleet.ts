import type { Language, Translate } from "../i18n";
import { type GrantedToday, oldestWaitStart } from "./approval";
import { formatDollars } from "./format";
import { activityInstant, type BadgeKind, groupSessions, sessionBadge } from "./groups";
import { type ModelOption, modelLabelOf } from "./models";
import type { Approval, Overview, OverviewState, SessionInfo } from "./overview";
import type { AccountLimits, LimitWindowName } from "./providers";
import { filterSessions } from "./search";
import { type Session, titleOf } from "./sessions";
import { topLevel } from "./subagents";
import { durationText, elapsedSince, elapsedText } from "./time";
import type { VendorNames } from "./vendors";

export type FleetFilter = "all" | Exclude<BadgeKind, "unknown">;

export const fleetFilters: readonly FleetFilter[] = [
  "all",
  "working",
  "awaiting",
  "paused",
  "archived",
];

export type FleetSortKey =
  | "title"
  | "kind"
  | "project"
  | "agent"
  | "model"
  | "cost"
  | "turns"
  | "activity";

export type FleetDirection = "ascending" | "descending";

export interface FleetSort {
  key: FleetSortKey;
  direction: FleetDirection;
}

export interface FleetRow {
  name: string;
  title: string;
  project: string;
  agent: string;
  model: string;
  vendor: string | null;
  kind: BadgeKind;
  cost: number | null;
  turns: number | null;
  activityAt: number | null;
  gateways: readonly string[];
  session: Session;
}

export interface UsageQuota {
  vendor: string;
  usedPercent: number;
  account: string;
  window: LimitWindowName;
}

export interface FleetSignals {
  overviews: ReadonlyMap<string, Overview>;
  infos: ReadonlyMap<string, SessionInfo>;
  awaiting: ReadonlySet<string>;
}

export interface FleetTotals {
  sessions: number;
  byKind: Record<BadgeKind, number>;
  cost: number;
  unknownCost: number;
}

const emptyCounts: Record<BadgeKind, number> = {
  archived: 0,
  paused: 0,
  awaiting: 0,
  working: 0,
  unknown: 0,
  idle: 0,
};

function overviewStateOf(overview: Overview | undefined): OverviewState | null {
  return overview?.state ?? null;
}

function rowOf(session: Session, signals: FleetSignals): FleetRow {
  const overview = signals.overviews.get(session.name);
  const info = signals.infos.get(session.name);
  const badge = sessionBadge(session, {
    overview: overviewStateOf(overview),
    awaiting: signals.awaiting.has(session.name),
  });
  return {
    name: session.name,
    title: titleOf(session),
    project: session.project,
    agent: session.agent,
    model: info?.model ?? "",
    vendor: overview?.vendor ?? null,
    kind: badge.kind,
    cost: session.usage?.cost ?? overview?.cost ?? null,
    turns: session.usage?.turns ?? null,
    activityAt: activityInstant(session, overview ?? null),
    gateways: session.gateways,
    session,
  };
}

export function fleetRows(sessions: readonly Session[], signals: FleetSignals): FleetRow[] {
  return topLevel([...sessions]).map((session) => rowOf(session, signals));
}

export function inSidebarOrder(
  sessions: readonly Session[],
  pinned: ReadonlySet<string>,
): Session[] {
  const groups = groupSessions(sessions, pinned);
  return [...groups.pinned, ...groups.recent, ...groups.archived];
}

export function activeRows(rows: readonly FleetRow[]): FleetRow[] {
  return [
    ...rows.filter((row) => row.kind === "working"),
    ...rows.filter((row) => row.kind === "awaiting"),
  ];
}

export type FleetSurface =
  | { kind: "all" }
  | { kind: "app" }
  | { kind: "schedules" }
  | { kind: "gateway"; name: string };

export function surfaceKey(surface: FleetSurface): string {
  return surface.kind === "gateway" ? `gateway:${surface.name}` : surface.kind;
}

export function fleetSurfacesOf(
  rows: readonly FleetRow[],
  configuredGateways: readonly string[],
): FleetSurface[] {
  const names = new Set([...configuredGateways, ...rows.flatMap((row) => row.gateways)]);
  const gateways = [...names]
    .sort((left, right) => left.localeCompare(right))
    .map((name): FleetSurface => ({ kind: "gateway", name }));
  return [{ kind: "all" }, { kind: "app" }, ...gateways, { kind: "schedules" }];
}

export function surfaceRows(
  rows: readonly FleetRow[],
  surface: FleetSurface,
  scheduled: ReadonlySet<string> = new Set(),
): FleetRow[] {
  switch (surface.kind) {
    case "all":
      return [...rows];
    case "schedules":
      return rows.filter((row) => scheduled.has(row.name));
    case "app":
      return rows.filter((row) => row.gateways.length === 0);
    case "gateway":
      return rows.filter((row) => row.gateways.includes(surface.name));
  }
}

function compareUsageQuota(left: UsageQuota, right: UsageQuota): number {
  return (
    left.usedPercent - right.usedPercent ||
    right.account.localeCompare(left.account) ||
    right.vendor.localeCompare(left.vendor) ||
    right.window.localeCompare(left.window)
  );
}

export function usageQuotaOf(accounts: readonly AccountLimits[]): UsageQuota | null {
  let best: UsageQuota | null = null;
  for (const account of accounts) {
    for (const limit of account.limits) {
      const candidate = {
        vendor: account.vendor,
        usedPercent: limit.usedPercent,
        account: account.account,
        window: limit.window,
      };
      if (best === null || compareUsageQuota(candidate, best) > 0) {
        best = candidate;
      }
    }
  }
  return best;
}

const gatewayIconLimit = 3;

export function gatewayStrip(gateways: readonly string[]): { shown: string[]; hidden: number } {
  const shownCount = gateways.length <= gatewayIconLimit ? gateways.length : gatewayIconLimit - 1;
  return { shown: gateways.slice(0, shownCount), hidden: gateways.length - shownCount };
}

export function countByKind(rows: readonly FleetRow[]): Record<BadgeKind, number> {
  const counts = { ...emptyCounts };
  for (const row of rows) {
    counts[row.kind] += 1;
  }
  return counts;
}

export function fleetTotals(rows: readonly FleetRow[]): FleetTotals {
  return {
    sessions: rows.length,
    byKind: countByKind(rows),
    cost: rows.reduce((sum, row) => (row.cost === null ? sum : sum + row.cost), 0),
    unknownCost: rows.filter((row) => row.cost === null).length,
  };
}

export function filterRows(
  rows: readonly FleetRow[],
  filter: FleetFilter,
  query: string,
): FleetRow[] {
  const matching = new Set(
    filterSessions(
      rows.map((row) => row.session),
      query,
    ).map((session) => session.name),
  );
  return rows.filter((row) => (filter === "all" || row.kind === filter) && matching.has(row.name));
}

const kindRank: Record<BadgeKind, number> = {
  awaiting: 0,
  working: 1,
  unknown: 2,
  idle: 3,
  paused: 4,
  archived: 5,
};

function compareText(left: string, right: string): number {
  return left.localeCompare(right);
}

function compareNullable(left: number | null, right: number | null): number {
  if (left === null && right === null) {
    return 0;
  }
  if (left === null) {
    return 1;
  }
  if (right === null) {
    return -1;
  }
  return left - right;
}

function compareByKey(left: FleetRow, right: FleetRow, key: FleetSortKey): number {
  switch (key) {
    case "title":
      return compareText(left.title, right.title);
    case "kind":
      return kindRank[left.kind] - kindRank[right.kind];
    case "project":
      return compareText(left.project, right.project);
    case "agent":
      return compareText(left.agent, right.agent);
    case "model":
      return compareText(left.model, right.model);
    case "cost":
      return compareNullable(left.cost, right.cost);
    case "turns":
      return compareNullable(left.turns, right.turns);
    case "activity":
      return compareNullable(left.activityAt, right.activityAt);
  }
}

export function toggleSort(sort: FleetSort | null, key: FleetSortKey): FleetSort | null {
  if (sort?.key !== key) {
    return { key, direction: "ascending" };
  }
  return sort.direction === "ascending" ? { key, direction: "descending" } : null;
}

export function costText(row: FleetRow, language: Language, t: Translate): string {
  if (row.cost !== null) {
    return formatDollars(language, row.cost);
  }
  return row.kind === "unknown" ? t("fleet.cost.unknown") : "";
}

export function rowModelText(
  row: FleetRow,
  models: readonly ModelOption[],
  vendorName: VendorNames,
): string {
  if (row.model !== "") {
    return modelLabelOf(models, row.vendor ?? "", row.model);
  }
  return row.vendor === null ? "" : vendorName(row.vendor);
}

export function quotaHintOf(quota: UsageQuota, t: Translate): string {
  return [quota.account, t(`fleet.window.${quota.window}`)]
    .filter((part) => part !== "")
    .join(", ");
}

export function spendText(spend: number | null, language: Language, t: Translate): string {
  return spend === null ? t("fleet.kpi.spendUnknown") : formatDollars(language, spend);
}

export function oldestWaitText(
  approvals: readonly Approval[],
  readAt: number,
  now: number,
  t: Translate,
): string | null {
  const start = oldestWaitStart(approvals, readAt);
  return start === null
    ? null
    : t("fleet.kpi.oldestWait", { elapsed: elapsedText(elapsedSince(start, now), t) });
}

export function approvalAgeText(
  approval: Approval,
  readAt: number,
  now: number,
  t: Translate,
): string {
  const start = oldestWaitStart([approval], readAt);
  if (start === null) {
    return "";
  }
  const elapsed = elapsedSince(start, now);
  return elapsed.unit === "seconds" ? durationText(now - start, t) : elapsedText(elapsed, t);
}

export function grantedText(granted: GrantedToday | null, t: Translate): string | null {
  if (granted === null) {
    return null;
  }
  if (granted.total === 0) {
    return t("fleet.granted.none");
  }
  const total = t(granted.total === 1 ? "fleet.granted.one" : "fleet.granted.many", {
    count: granted.total,
  });
  return granted.remote === null
    ? total
    : t("fleet.granted.withRemote", { granted: total, count: granted.remote });
}

export function awaitingAgeText(
  name: string,
  approvals: readonly Approval[],
  readAt: number,
  now: number,
  t: Translate,
): string {
  const approval = approvals.find((candidate) => candidate.session === name);
  const start = approval === undefined ? null : oldestWaitStart([approval], readAt);
  return start === null ? "" : durationText(Math.max(0, now - start), t);
}

export function sortRows(rows: readonly FleetRow[], sort: FleetSort | null): FleetRow[] {
  if (sort === null) {
    return [...rows];
  }
  const sign = sort.direction === "ascending" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const nullsLast = sort.key === "cost" || sort.key === "turns" || sort.key === "activity";
      const compared = compareByKey(left.row, right.row, sort.key);
      const nullOnLeft = nullsLast && isMissing(left.row, sort.key);
      const nullOnRight = nullsLast && isMissing(right.row, sort.key);
      if (nullOnLeft !== nullOnRight) {
        return nullOnLeft ? 1 : -1;
      }
      return sign * compared || left.index - right.index;
    })
    .map(({ row }) => row);
}

function isMissing(row: FleetRow, key: FleetSortKey): boolean {
  switch (key) {
    case "cost":
      return row.cost === null;
    case "turns":
      return row.turns === null;
    case "activity":
      return row.activityAt === null;
    default:
      return false;
  }
}
