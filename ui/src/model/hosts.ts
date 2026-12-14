import type { Language, MessageKey, Translate } from "../i18n";
import type { Listing } from "./listing";
import { decodeJson, isRow, type Row, text } from "./wire";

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
  keyChanged: boolean;
  maxSessions: number;
}

export type HostState = "online" | "offline" | "keyChanged" | "unchecked" | "checked";

export type HostTone = "ok" | "err" | "di" | "fg";

const noHostsReply = "null";

function instant(row: Row, key: string): number | null {
  const milliseconds = Date.parse(text(row, key));
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

function finiteNumber(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function sessionCap(row: Row): number {
  const value = row.maxsessions;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}

function parseHost(value: unknown): HostRow | null {
  if (!isRow(value)) {
    return null;
  }
  const name = text(value, "name");
  if (name === "") {
    return null;
  }
  return {
    name,
    local: false,
    ssh: text(value, "ssh"),
    workspace: text(value, "workspace"),
    load: finiteNumber(value, "load"),
    loadAt: instant(value, "loadat"),
    cores: finiteNumber(value, "cores"),
    memoryBytes: finiteNumber(value, "memorybytes"),
    keyChanged: text(value, "keychanged") !== "",
    maxSessions: sessionCap(value),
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
    keyChanged: false,
    maxSessions: 0,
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

export function hostTable(remote: readonly HostRow[]): HostRow[] {
  return [localHost(), ...[...remote].sort(byName)];
}

export function hostState(host: HostRow, daemonOnline: boolean): HostState {
  if (host.local) {
    return daemonOnline ? "online" : "offline";
  }
  if (host.keyChanged) {
    return "keyChanged";
  }
  return host.loadAt === null ? "unchecked" : "checked";
}

export interface HostStateLook {
  key: MessageKey;
  tone: HostTone;
}

const stateLooks: Record<HostState, HostStateLook> = {
  online: { key: "hosts.state.online", tone: "ok" },
  offline: { key: "hosts.state.offline", tone: "di" },
  keyChanged: { key: "hosts.state.keyChanged", tone: "err" },
  unchecked: { key: "hosts.state.unchecked", tone: "di" },
  checked: { key: "hosts.state.checked", tone: "fg" },
};

export function hostStateLook(host: HostRow, daemonOnline: boolean): HostStateLook {
  return stateLooks[hostState(host, daemonOnline)];
}

export function staleHostsKey(
  daemonOnline: boolean,
  listing: Listing<HostRow> | null,
): MessageKey | null {
  return listing?.ok === true && !daemonOnline ? "hosts.stale" : null;
}

export function loadText(host: HostRow, language: Language): string | null {
  if (host.load === null) {
    return null;
  }
  return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(host.load);
}

export function capKey(count: number): MessageKey {
  return count === 1 ? "hosts.cap.one" : "hosts.cap.many";
}

export function hostAddCommand(t: Translate): string {
  return `herrscher host add --name=${t("command.token.name")} --ssh=${t("command.token.target")} --workspace=${t("command.token.absolutePath")} --allow-project=${t("command.token.project")}`;
}

export function hostTrustCommands(name: string, t: Translate): string {
  const fingerprintStep = `herrscher host trust --name=${name}`;
  return `${fingerprintStep}\n${fingerprintStep} --host-key=${t("command.token.fingerprint")}`;
}

export function isHostMissing(host: string, hosts: readonly HostRow[]): boolean {
  return host !== "" && !hosts.some((row) => row.name === host);
}
