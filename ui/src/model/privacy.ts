import type { MessageKey, Translate } from "../i18n";
import { oneOf } from "./health";
import type { Listing, Reading } from "./listing";
import { type Elapsed, elapsedSince } from "./time";
import { decodeJson, isRow, type Row, text } from "./wire";

export const deviceStatuses = ["active", "expired", "revoked", "unknown"] as const;
export type DeviceStatus = (typeof deviceStatuses)[number];

export const certificateStates = ["valid", "renewal_due", "expired", "unknown"] as const;
export type CertificateState = (typeof certificateStates)[number];

export const routes = ["local", "tailnet"] as const;
export type DeviceRoute = (typeof routes)[number];

const zeroInstantPrefix = "0001-01-01T";
const nanosecondsPerMillisecond = 1_000_000;

export interface DeviceRow {
  id: string;
  name: string;
  role: string;
  status: DeviceStatus;
  route: DeviceRoute;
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
  if (id === "" || status === null || route === null || certificate === null) {
    return null;
  }
  return {
    id,
    name: text(value, "name"),
    role: text(value, "role"),
    status,
    route,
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

export function deviceStatusLook(status: DeviceStatus): Look {
  return statusLooks[status];
}

export function certificateLook(state: CertificateState): Look {
  return certificateLooks[state];
}

export function staleKey(daemonOnline: boolean, read: boolean): MessageKey | null {
  return read && !daemonOnline ? "privacy.stale" : null;
}

export function pageRead(
  access: Reading<DeviceListing> | null,
  requests: Listing<ApprovalRequest> | null,
): boolean {
  return access?.ok === true && requests?.ok === true;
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
