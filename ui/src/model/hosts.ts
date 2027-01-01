import type { Language, MessageKey, Translate } from "../i18n";
import { callOf, displayLine, type VerbCall } from "../verbs/call";
import {
  hostAdd,
  hostCheck,
  hostProvision,
  hostRemove,
  hostSet,
  hostStart,
  hostTrust,
} from "../verbs/catalog";
import { family } from "../verbs/declare";
import { formatDollars, formatMemory, formatMemoryFigure } from "./format";
import { type HostLimits, hostLimitsOf } from "./hostLimits";
import { maskedText } from "./maskedSecret";
import { elapsedSince, elapsedText } from "./time";
import { decodeJson, instant, isRow, optionalCount, type Row, text, textList } from "./wire";

export const localHostName = "local";

export interface HostRow {
  name: string;
  local: boolean;
  ssh: string;
  workspace: string;
  load: number | null;
  loadAt: number | null;
  cores: number | null;
  memoryBytes: number | null;
  memoryUsedBytes: number | null;
  reachable: boolean | null;
  reachableAt: number | null;
  resourcesAt: number | null;
  keyChanged: boolean;
  maxSessions: number;
  whenFull: FullPolicy;
  projects: string[];
  allProjects: boolean;
  sessions: number | null;
  ephemeral: boolean;
  hourlyPrice: HostPrice | null;
  startAt: number | null;
  startable: boolean;
  startSeconds: number | null;
  nearImages?: true;
  system: string;
  guards: string[];
  transports: string[];
  container: boolean;
  disposable: boolean;
  providers: string[];
  limits: HostLimits | null;
}

export interface HostPrice {
  amount: number;
  currency: string;
}

export const fullPolicies = ["refuse", "wait"] as const;
export type FullPolicy = (typeof fullPolicies)[number];

const noHostsReply = "null";

function finiteNumber(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function sessionCap(row: Row): number {
  const value = row.maxsessions;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}

function optionalBoolean(row: Row, key: string): boolean | null {
  const value = row[key];
  return typeof value === "boolean" ? value : null;
}

function fullPolicy(row: Row): FullPolicy {
  return text(row, "whenfull") === "wait" ? "wait" : "refuse";
}

function sessionCount(row: Row): number | null {
  const value = finiteNumber(row, "sessions");
  return value !== null && Number.isInteger(value) && value >= 0 ? value : null;
}

const currencyCode = /^[A-Z]{3}$/;

function hourlyPrice(row: Row): HostPrice | null {
  const price = row.hourlyprice;
  if (!isRow(price)) {
    return null;
  }
  const amount = text(price, "amount");
  const currency = text(price, "currency");
  const parsed = Number(amount);
  return amount === "" || !currencyCode.test(currency) || !Number.isFinite(parsed)
    ? null
    : { amount: parsed, currency };
}

function parseHost(value: unknown): HostRow | null {
  if (!isRow(value)) {
    return null;
  }
  const name = text(value, "name");
  if (name === "") {
    return null;
  }
  const local = value.local === true;
  return {
    name: local ? localHostName : name,
    local,
    ssh: text(value, "ssh"),
    workspace: text(value, "workspace"),
    load: finiteNumber(value, "load"),
    loadAt: instant(value, "loadat"),
    cores: finiteNumber(value, "cores"),
    memoryBytes: finiteNumber(value, "memorybytes"),
    memoryUsedBytes: finiteNumber(value, "memoryusedbytes"),
    reachable: optionalBoolean(value, "reachable"),
    reachableAt: instant(value, "reachableat"),
    resourcesAt: instant(value, "resourcesat"),
    keyChanged: text(value, "keychanged") !== "",
    maxSessions: sessionCap(value),
    whenFull: fullPolicy(value),
    projects: textList(value, "projects"),
    allProjects: value.allprojects === true,
    sessions: sessionCount(value),
    ephemeral: value.ephemeral === true,
    hourlyPrice: hourlyPrice(value),
    startAt: instant(value, "startat"),
    startable: value.startable === true,
    startSeconds: optionalCount(value, "startseconds"),
    system: text(value, "system"),
    guards: textList(value, "guards"),
    transports: textList(value, "transports"),
    container: value.container === true,
    disposable: value.disposable === true,
    providers: textList(value, "providers"),
    limits: hostLimitsOf(value),
    ...(value.nearimages === true ? { nearImages: true } : {}),
  };
}

export function parseHostRows(json: string): HostRow[] | null {
  if (json.trim() === noHostsReply) {
    return [];
  }
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const hosts: HostRow[] = [];
  for (const value of decoded) {
    const host = parseHost(value);
    if (host === null) {
      return null;
    }
    hosts.push(host);
  }
  return hosts;
}

export function localHost(): HostRow {
  return {
    name: localHostName,
    local: true,
    ssh: "",
    workspace: "",
    load: null,
    loadAt: null,
    cores: null,
    memoryBytes: null,
    memoryUsedBytes: null,
    reachable: null,
    reachableAt: null,
    resourcesAt: null,
    keyChanged: false,
    maxSessions: 0,
    whenFull: "refuse",
    projects: [],
    allProjects: false,
    sessions: null,
    ephemeral: false,
    hourlyPrice: null,
    startAt: null,
    startable: false,
    startSeconds: null,
    system: "",
    guards: [],
    transports: [],
    container: false,
    disposable: false,
    providers: [],
    limits: null,
  };
}

function byName(left: HostRow, right: HostRow): number {
  return left.name.localeCompare(right.name);
}

export function loadRatio(host: HostRow): number | null {
  if (host.load === null || host.cores === null || host.cores <= 0) {
    return null;
  }
  return Math.min(1, host.load / host.cores);
}

export function sessionsOnHost(
  host: Pick<HostRow, "name" | "local">,
  sessionHosts: readonly string[],
): number {
  return sessionHosts.filter((sessionHost) =>
    host.local ? sessionHost === "" : sessionHost === host.name,
  ).length;
}

export function hostTable(hosts: readonly HostRow[]): HostRow[] {
  const local = hosts.find((host) => host.local) ?? localHost();
  return [local, ...remoteHostsOf(hosts).sort(byName)];
}

export function isHostAsleep(host: HostRow): boolean {
  return host.ephemeral && host.startAt === null;
}

export function awakeHosts(hosts: readonly HostRow[]): HostRow[] {
  return hostTable(hosts).filter((host) => !isHostAsleep(host));
}

export function remoteHostsOf(hosts: readonly HostRow[]): HostRow[] {
  return hosts.filter((host) => !host.local);
}

export function cpuPercent(host: HostRow): number | null {
  const ratio = loadRatio(host);
  return ratio === null ? null : Math.round(ratio * 100);
}

export function sessionsLabel(host: HostRow, count: number): string {
  return host.maxSessions > 0 ? `${count} / ${host.maxSessions}` : `${count}`;
}

export function memoryText(host: HostRow, language: Language): string | null {
  return host.memoryBytes === null ? null : formatMemory(language, host.memoryBytes);
}

export function memoryUsageText(host: HostRow, language: Language): string | null {
  if (host.memoryBytes === null || host.memoryUsedBytes === null) {
    return null;
  }
  return `${formatMemoryFigure(language, host.memoryUsedBytes)} / ${formatMemory(language, host.memoryBytes)}`;
}

export function memoryUsedPercent(host: HostRow): number | null {
  if (host.memoryBytes === null || host.memoryUsedBytes === null || host.memoryBytes <= 0) {
    return null;
  }
  return Math.round(Math.min(1, host.memoryUsedBytes / host.memoryBytes) * 100);
}

export function measuredRamPercent(host: HostRow): number | null {
  return host.resourcesAt === null ? null : memoryUsedPercent(host);
}

export function measuredLoadRatio(host: HostRow): number | null {
  return host.loadAt === null ? null : loadRatio(host);
}

export interface HostStanding {
  key: MessageKey;
  tone: "ok" | "err" | "idle";
  up: boolean;
}

export function hostStanding(host: HostRow, daemonOnline: boolean): HostStanding {
  if (isHostAsleep(host) || (host.local && !daemonOnline)) {
    return { key: "fleet.hosts.offline", tone: "idle", up: false };
  }
  if (host.keyChanged) {
    return { key: "hosts.state.keyChanged", tone: "err", up: false };
  }
  if (host.local) {
    return { key: "hosts.state.online", tone: "ok", up: true };
  }
  if (host.reachable === null || host.reachableAt === null) {
    return { key: "hosts.state.unchecked", tone: "idle", up: true };
  }
  return host.reachable
    ? { key: "fleet.hosts.reachable", tone: "ok", up: true }
    : { key: "fleet.hosts.unreachable", tone: "err", up: false };
}

export interface HostPresence {
  key: MessageKey;
  tone: "ok" | "err" | "neutral";
}

export function hostPresence(host: HostRow, daemonOnline: boolean): HostPresence {
  if (host.keyChanged) {
    return { key: "hosts.state.keyChanged", tone: "err" };
  }
  const { key, tone } = hostStanding(host, daemonOnline);
  return tone === "ok"
    ? { key: "hosts.online", tone }
    : { key, tone: tone === "idle" ? "neutral" : tone };
}

export function hostPriceText(host: HostRow, language: Language): string | null {
  if (host.hourlyPrice === null) {
    return null;
  }
  const { amount, currency } = host.hourlyPrice;
  return currency === "USD"
    ? formatDollars(amount)
    : new Intl.NumberFormat(language, { style: "currency", currency }).format(amount);
}

export function hostFacts(host: HostRow, language: Language, t: Translate): string {
  const cores =
    host.cores === null
      ? ""
      : t(host.cores === 1 ? "fleet.hosts.cores.one" : "fleet.hosts.cores.many", {
          count: host.cores,
        });
  const price = hostPriceText(host, language);
  return [
    host.container ? "" : maskedText(host.ssh) || host.system,
    host.container ? t("hosts.container", { cores }).trim() : cores,
    memoryText(host, language) ?? "",
    ...host.guards,
    price === null ? "" : t("move.hourly", { price }),
  ]
    .filter((fact) => fact !== "")
    .join(", ");
}

export function measuredAgoText(
  measuredAt: number | null,
  now: number,
  t: Translate,
): string | null {
  if (measuredAt === null) {
    return null;
  }
  const elapsed = elapsedSince(measuredAt, now);
  return elapsed.unit === "yesterday"
    ? t("fleet.hosts.measuredYesterday")
    : t("fleet.hosts.measured", { elapsed: elapsedText(elapsed, t) });
}

export function hostAddCommand(t: Translate): string {
  return displayLine(
    callOf(hostAdd, {
      name: t("command.token.name"),
      ssh: t("command.token.target"),
      workspace: t("command.token.absolutePath"),
      "allow-project": t("command.token.project"),
    }),
  );
}

export function hostTrustCommands(name: string, t: Translate): string {
  const fingerprintStep = displayLine(callOf(hostTrust, { name }));
  return `${fingerprintStep}\n${displayLine(callOf(hostTrust, { name, "host-key": t("command.token.fingerprint") }))}`;
}

export function isHostMissing(host: string, hosts: readonly HostRow[]): boolean {
  return host !== "" && !hosts.some((row) => row.name === host);
}

export function setWhenFullCall(name: string, policy: FullPolicy): VerbCall {
  return callOf(hostSet, { name, "when-full": policy });
}

export function setMaxSessionsCall(name: string, maxSessions: string): VerbCall {
  return callOf(hostSet, { name, "max-sessions": maxSessions.trim() });
}

export function allowProjectsCall(name: string, projects: string): VerbCall {
  return callOf(hostSet, { name, "allow-project": projects.trim() });
}

export function allowAllProjectsCall(name: string): VerbCall {
  return callOf(hostSet, { name, "allow-all-projects": true });
}

export function checkHostCall(name: string): VerbCall {
  return callOf(hostCheck, { name });
}

export interface HostDraft {
  name: string;
  ssh: string;
  workspace: string;
  projects: string;
}

export function hostDraftReady(draft: HostDraft): boolean {
  return [draft.name, draft.ssh, draft.workspace, draft.projects].every(
    (value) => value.trim() !== "",
  );
}

export function draftFingerprint(draft: HostDraft): string {
  return JSON.stringify(hostAddInput(draft, null));
}

function hostAddInput(draft: HostDraft, hostKey: string | null) {
  const projects = draft.projects.trim();
  return {
    name: draft.name.trim(),
    ssh: draft.ssh.trim(),
    workspace: draft.workspace.trim(),
    "host-key": hostKey === null ? undefined : hostKey.trim(),
    "allow-project": projects === "" ? undefined : projects,
  };
}

export function hostAddCall(draft: HostDraft, hostKey: string | null): VerbCall {
  return callOf(hostAdd, hostAddInput(draft, hostKey));
}

export function hostProvisionCall(name: string): VerbCall {
  return callOf(hostProvision, { name });
}

export function hostStartCall(name: string): VerbCall {
  return callOf(hostStart, { name });
}

export function hostRemoveCall(name: string): VerbCall {
  return callOf(hostRemove, { name });
}

export const hostRowsVerb = family("host").read("list", parseHostRows, { json: true });
