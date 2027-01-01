import type { MessageKey } from "../i18n";
import { callOf, type VerbCall } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import { oneOf } from "./health";
import { type ConnectionCall, type ConnectionShare, connectionUnshareVerb } from "./privacy";
import { decodeJson, instant, isRow, optionalCount, parseAll, type Row, text } from "./wire";

export const sessionScopes = ["me", "project", "org"] as const;
export type SessionScope = (typeof sessionScopes)[number];

export const pcAccessLevels = ["refuse", "ask", "accept"] as const;
export type PcAccessLevel = (typeof pcAccessLevels)[number];

export interface PcGrant {
  name: string;
  minutes: number;
}

export interface PrivacySettings {
  sessions: SessionScope;
  commandLog: boolean;
  pcAccess: PcAccessLevel;
  pcOpen: PcGrant[];
  publicLinks: number | null;
}

export type PrivacyChange =
  | { field: "sessions"; value: SessionScope }
  | { field: "commandLog"; value: boolean }
  | { field: "pcAccess"; value: PcAccessLevel };

function parsePcGrant(row: Row): PcGrant | null {
  const name = text(row, "name");
  const minutes = optionalCount(row, "minutes");
  return name === "" || minutes === null ? null : { name, minutes };
}

export function parsePrivacySettings(json: string): PrivacySettings | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const sessions = oneOf(text(decoded, "sessions"), sessionScopes);
  const pcAccess = oneOf(text(decoded, "pcaccess"), pcAccessLevels);
  if (sessions === null || pcAccess === null || typeof decoded.commandlog !== "boolean") {
    return null;
  }
  return {
    sessions,
    commandLog: decoded.commandlog,
    pcAccess,
    pcOpen: parseAll(Array.isArray(decoded.pcopen) ? decoded.pcopen : [], parsePcGrant) ?? [],
    publicLinks: optionalCount(decoded, "publiclinks"),
  };
}

const privacyFamily = family("privacy");

export const privacyShowVerb = privacyFamily.read("show", parsePrivacySettings, { json: true });

export const privacySetVerb = privacyFamily.act("set", {
  params: {
    sessions: textParam(),
    "command-log": textParam(),
    "pc-access": textParam(),
  },
});

export function privacySetCall(change: PrivacyChange): VerbCall {
  if (change.field === "sessions") {
    return callOf(privacySetVerb, { sessions: change.value });
  }
  if (change.field === "commandLog") {
    return callOf(privacySetVerb, { "command-log": String(change.value) });
  }
  return callOf(privacySetVerb, { "pc-access": change.value });
}

export interface SharedItem {
  id: string;
  kind: string;
  name: string;
  brand: string | null;
  level: string;
  target: { name: string; kind: string; members: number | null };
  since: number | null;
  remove: VerbCall;
}

const privacyUnshareVerb = privacyFamily.act("unshare", { operands: ["id"] as const });

function nonEmpty(value: string): string | null {
  return value === "" ? null : value;
}

function parseSharedItem(row: Row): SharedItem | null {
  const id = text(row, "id");
  const name = text(row, "name");
  if (id === "" || name === "" || !isRow(row.target)) {
    return null;
  }
  return {
    id,
    kind: text(row, "kind"),
    name,
    brand: nonEmpty(text(row, "brand")),
    level: text(row, "level"),
    target: {
      name: text(row.target, "name"),
      kind: text(row.target, "kind"),
      members: optionalCount(row.target, "members"),
    },
    since: instant(row, "since"),
    remove: callOf(privacyUnshareVerb, { operands: [id] }),
  };
}

export function parseSharedItems(json: string): SharedItem[] | null {
  const decoded = decodeJson(json);
  return Array.isArray(decoded) ? parseAll(decoded, parseSharedItem) : null;
}

export const privacySharesVerb = privacyFamily.read("shares", parseSharedItems, { json: true });

export function sharedFromConnection(share: ConnectionShare): SharedItem {
  return {
    id: share.id,
    kind: "connection",
    name: share.connection,
    brand: share.connection,
    level: share.level,
    target: { name: share.target, kind: "person", members: null },
    since: share.createdAt,
    remove: callOf(connectionUnshareVerb, { operands: [share.connection, share.target] }),
  };
}

export function distinctRecipients(items: readonly SharedItem[]): number {
  return new Set(items.map((item) => item.target.name)).size;
}

export interface AccessEvent {
  time: number | null;
  person: string;
  targetKind: "person" | "team";
  event: string;
  subject: string;
  minutes: number | null;
}

function parseAccessEvent(row: Row): AccessEvent | null {
  const event = text(row, "event");
  return event === ""
    ? null
    : {
        time: instant(row, "time"),
        person: text(row, "person"),
        targetKind: text(row, "kind") === "team" ? "team" : "person",
        event,
        subject: text(row, "subject"),
        minutes: optionalCount(row, "minutes"),
      };
}

export function parseAccessEvents(json: string): AccessEvent[] | null {
  const decoded = decodeJson(json);
  return Array.isArray(decoded) ? parseAll(decoded, parseAccessEvent) : null;
}

export const privacyJournalVerb = privacyFamily.read("journal", parseAccessEvents, { json: true });

export function accessEventFromCall(call: ConnectionCall): AccessEvent {
  return {
    time: call.time,
    person: call.person,
    targetKind: "person",
    event: "connection_used",
    subject: call.connection,
    minutes: null,
  };
}

const accessEventKeys = new Map<string, MessageKey>([
  ["session_opened", "privacy.journal.sessionOpened"],
  ["pc_granted", "privacy.journal.pcGranted"],
  ["project_read", "privacy.journal.projectRead"],
  ["connection_used", "privacy.journal.connectionUsed"],
]);

export function accessEventKey(event: AccessEvent): MessageKey {
  if (event.event === "pc_granted" && event.minutes === null) {
    return "privacy.journal.pcGrantedOpen";
  }
  return accessEventKeys.get(event.event) ?? "privacy.journal.unknown";
}

const shareKindKeys = new Map<string, MessageKey>([
  ["session", "privacy.shares.kind.session"],
  ["project", "privacy.shares.kind.project"],
  ["connection", "privacy.shares.kind.connection"],
  ["person", "privacy.shares.kind.person"],
  ["team", "privacy.shares.kind.team"],
]);

const shareLevelKeys = new Map<string, MessageKey>([
  ["read", "privacy.shares.level.read"],
  ["use", "privacy.shares.level.use"],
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
