import type { MessageKey, Translate } from "../i18n";
import { callOf, type VerbCall } from "../verbs/call";
import { family, flag, number as numberParam, text as textParam } from "../verbs/declare";
import { oneOf } from "./health";
import { type Elapsed, elapsedSince } from "./time";
import { decodeJson, isRow, type Row, text } from "./wire";

export const deviceStatuses = ["active", "expired", "revoked", "unknown"] as const;
export type DeviceStatus = (typeof deviceStatuses)[number];

export const certificateStates = ["valid", "renewal_due", "expired", "unknown"] as const;
export type CertificateState = (typeof certificateStates)[number];

export const routes = ["local", "tailnet"] as const;
export type DeviceRoute = (typeof routes)[number];

export const platforms = ["computer", "phone"] as const;
export type DevicePlatform = (typeof platforms)[number];

const zeroInstantPrefix = "0001-01-01T";
const nanosecondsPerMillisecond = 1_000_000;

export interface DeviceRow {
  id: string;
  name: string;
  role: string;
  status: DeviceStatus;
  route: DeviceRoute;
  platform: DevicePlatform;
  login: string;
  node: string;
  lastSeen: number | null;
  certificate: CertificateState;
  certExpiresAt: number | null;
}

export interface PendingPairing {
  name: string;
  role: string;
  fingerprint: string;
  redeemedAt: number | null;
}

export interface DeviceListing {
  devices: DeviceRow[];
  pending: PendingPairing | null;
}

export interface ApprovalRequest {
  id: string;
  session: string;
  tool: string;
  subject: string;
  ageNanoseconds: number;
}

function instant(row: Row, key: string): number | null {
  const value = text(row, key);
  if (value === "" || value.startsWith(zeroInstantPrefix)) {
    return null;
  }
  const milliseconds = Date.parse(value);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

function parseDevice(value: unknown): DeviceRow | null {
  if (!isRow(value)) {
    return null;
  }
  const id = text(value, "id");
  const status = oneOf(text(value, "status"), deviceStatuses);
  const route = oneOf(text(value, "route"), routes);
  const certificate = oneOf(text(value, "certificate"), certificateStates);
  const platform = oneOf(text(value, "platform"), platforms);
  if (id === "" || status === null || route === null || certificate === null || platform === null) {
    return null;
  }
  return {
    id,
    name: text(value, "name"),
    role: text(value, "role"),
    status,
    route,
    platform,
    login: text(value, "login"),
    node: text(value, "node"),
    lastSeen: instant(value, "lastSeen"),
    certificate,
    certExpiresAt: instant(value, "certExpiresAt"),
  };
}

function parsePending(value: unknown): PendingPairing | null {
  if (!isRow(value)) {
    return null;
  }
  return {
    name: text(value, "name"),
    role: text(value, "role"),
    fingerprint: text(value, "fingerprint"),
    redeemedAt: instant(value, "redeemedAt"),
  };
}

export function parseDeviceListing(json: string): DeviceListing | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.devices)) {
    return null;
  }
  const devices: DeviceRow[] = [];
  for (const value of decoded.devices) {
    const device = parseDevice(value);
    if (device === null) {
      return null;
    }
    devices.push(device);
  }
  if (decoded.pending === undefined) {
    return { devices, pending: null };
  }
  const pending = parsePending(decoded.pending);
  return pending === null ? null : { devices, pending };
}

function parseRequest(value: unknown): ApprovalRequest | null {
  if (!isRow(value)) {
    return null;
  }
  const id = text(value, "id");
  const ageNanoseconds = value.age;
  if (id === "" || typeof ageNanoseconds !== "number" || !Number.isFinite(ageNanoseconds)) {
    return null;
  }
  return {
    id,
    session: text(value, "session"),
    tool: text(value, "tool"),
    subject: text(value, "subject"),
    ageNanoseconds: Math.max(0, ageNanoseconds),
  };
}

export function parseApprovalRequests(json: string): ApprovalRequest[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const requests: ApprovalRequest[] = [];
  for (const value of decoded) {
    const request = parseRequest(value);
    if (request === null) {
      return null;
    }
    requests.push(request);
  }
  return requests;
}

export function requestAge(request: ApprovalRequest, now: number): Elapsed {
  const askedAt = now - Math.floor(request.ageNanoseconds / nanosecondsPerMillisecond);
  return elapsedSince(askedAt, now);
}

export interface Look {
  key: MessageKey;
  tone: "ok" | "warn" | "err" | "di";
}

const statusLooks: Record<DeviceStatus, Look> = {
  active: { key: "privacy.status.active", tone: "ok" },
  expired: { key: "privacy.status.expired", tone: "di" },
  revoked: { key: "privacy.status.revoked", tone: "err" },
  unknown: { key: "privacy.status.unknown", tone: "di" },
};

const certificateLooks: Record<CertificateState, Look> = {
  valid: { key: "privacy.certificate.valid", tone: "ok" },
  renewal_due: { key: "privacy.certificate.renewalDue", tone: "warn" },
  expired: { key: "privacy.certificate.expired", tone: "err" },
  unknown: { key: "privacy.certificate.unknown", tone: "di" },
};

const deviceRoleKeys = new Map<string, MessageKey>([
  ["owner", "privacy.role.owner"],
  ["operator", "privacy.role.operator"],
  ["member", "privacy.role.member"],
  ["viewer", "privacy.role.viewer"],
]);

export function deviceRoleKey(role: string): MessageKey | null {
  return deviceRoleKeys.get(role) ?? null;
}

const shareKindKeys = new Map<string, MessageKey>([["person", "privacy.shares.kind.person"]]);

const shareLevelKeys = new Map<string, MessageKey>([
  ["lire", "privacy.shares.level.read"],
  ["écrire", "privacy.shares.level.write"],
  ["envoyer", "privacy.shares.level.send"],
  ["administrer", "privacy.shares.level.admin"],
]);

export function shareKindKey(kind: string): MessageKey {
  return shareKindKeys.get(kind) ?? "privacy.shares.kind.unknown";
}

export function shareLevelKey(level: string): MessageKey {
  return shareLevelKeys.get(level) ?? "privacy.shares.level.unknown";
}

export function deviceStatusLook(status: DeviceStatus): Look {
  return statusLooks[status];
}

export function certificateLook(state: CertificateState): Look {
  return certificateLooks[state];
}

export function staleKey(daemonOnline: boolean, read: boolean): MessageKey | null {
  return read && !daemonOnline ? "privacy.stale" : null;
}

export function oldestRead(readAts: (number | null)[]): number | null {
  const known = readAts.filter((readAt): readAt is number => readAt !== null);
  return known.length === readAts.length ? Math.min(...known) : null;
}

export function devicePairCommand(t: Translate): string {
  return `herrscher device pair --name=${t("command.token.name")} --role=${t("command.token.role")}`;
}

export function devicePairingAnswerCommands(t: Translate): string {
  const code = t("command.token.code");
  return [
    `herrscher device approve --code=${code}`,
    `herrscher device approve --code=${code} --fingerprint=${t("command.token.fingerprint")}`,
    `herrscher device deny --code=${code}`,
  ].join("\n");
}

export function deviceRevokeCommand(t: Translate): string {
  return `herrscher device revoke --id=${t("command.token.id")}`;
}

export function approvalAnswerCommands(t: Translate): string {
  const id = t("command.token.id");
  return [`herrscher approve allow ${id}`, `herrscher approve deny ${id}`].join("\n");
}

export interface ConnectionShare {
  id: string;
  connection: string;
  kind: string;
  target: string;
  level: string;
  createdAt: number | null;
}

function parseShare(value: unknown): ConnectionShare | null {
  if (!isRow(value)) {
    return null;
  }
  const id = text(value, "id");
  const connection = text(value, "connection");
  if (id === "" || connection === "") {
    return null;
  }
  return {
    id,
    connection,
    kind: text(value, "kind"),
    target: text(value, "target"),
    level: text(value, "level"),
    createdAt: instant(value, "createdAt"),
  };
}

export function parseShares(json: string): ConnectionShare[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const shares: ConnectionShare[] = [];
  for (const value of decoded) {
    const share = parseShare(value);
    if (share === null) {
      return null;
    }
    shares.push(share);
  }
  return shares;
}

export function distinctRecipients(shares: ConnectionShare[]): number {
  return new Set(shares.map((share) => share.target)).size;
}

export function shareRemoveCall(share: ConnectionShare): VerbCall {
  return callOf(connectionUnshareVerb, { operands: [share.connection, share.target] });
}

export const journalRowLimit = 50;

const connectionFamily = family("connection");
const connectionUnshareVerb = connectionFamily.act("unshare", {
  operands: ["connection", "target"] as const,
});
export const connectionLogVerb = connectionFamily.read("log", parseConnectionCalls, {
  json: true,
  params: { ref: textParam(), limit: numberParam(), group: flag() },
});
export const journalReadWidth = 4;

export interface ConnectionCall {
  time: number;
  connection: string;
  person: string;
  session: string;
}

function parseCall(value: unknown): ConnectionCall | null {
  if (!isRow(value)) {
    return null;
  }
  const time = instant(value, "time");
  const connection = text(value, "connection");
  if (time === null || connection === "") {
    return null;
  }
  return { time, connection, person: text(value, "person"), session: text(value, "session") };
}

export function parseConnectionIds(json: string): string[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const ids: string[] = [];
  for (const value of decoded) {
    if (!isRow(value) || text(value, "id") === "") {
      return null;
    }
    ids.push(text(value, "id"));
  }
  return ids;
}

export function parseConnectionCalls(json: string): ConnectionCall[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const calls: ConnectionCall[] = [];
  for (const value of decoded) {
    const call = parseCall(value);
    if (call === null) {
      return null;
    }
    calls.push(call);
  }
  return calls;
}

export interface ConnectionJournal {
  calls: ConnectionCall[];
  denied: number;
  unreadable: number;
}

export function mergeJournal(groups: ConnectionCall[][]): ConnectionCall[] {
  return groups
    .flat()
    .sort((earlier, later) => later.time - earlier.time)
    .slice(0, journalRowLimit);
}

export const connectionSharesVerb = connectionFamily.read("list", parseShares, {
  json: true,
  params: { shared: flag() },
});

export const connectionIdsVerb = connectionFamily.read("list", parseConnectionIds, { json: true });

export const approveListVerb = family("approve").read("list", parseApprovalRequests, {
  json: true,
});

export const deviceListVerb = family("device").read("list", parseDeviceListing, { json: true });
