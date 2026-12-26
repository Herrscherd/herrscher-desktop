import type { Failure } from "../daemon";
import type { Language, MessageKey } from "../i18n";
import { read } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import { type AvatarFrame, parseFrame } from "./avatarFrame";
import { capitalized } from "./format";
import { type Session, titleOf } from "./sessions";
import {
  decodeJson,
  flagsOf,
  isRow,
  optionalCount,
  positiveNumber,
  type Row,
  text,
  textList,
} from "./wire";

export type SwitchState = "inherit" | "on" | "off" | "invalid";

export interface BotIdentity {
  gateway: string;
  handle: string;
  push: boolean;
  renamesPerHour: number | null;
  place: string;
}

export interface SoulHolder {
  name: string;
  title: string;
}

export interface DeliveredFile {
  path: string;
  source: string;
  includes: string[];
  readers: string[];
  servers: number | null;
  permission: string;
}

export interface AgentProfile {
  name: string;
  description: string;
  color: string;
  avatar: string;
  language: string;
  tags: string[];
  backend: string;
  model: string;
  host: string;
  account: string;
  accountFallback: SwitchState;
  fallbackVendor: string;
  fallbackModel: string;
  sessionCostBudget: number;
  isDefault: boolean;
  soul: string;
  reply: string;
  channels: string[];
  tokens: Record<string, boolean>;
  contextDelta: SwitchState;
  stablePrefix: SwitchState;
  createdAt: string;
  sessionCount: number | null;
  memoryCount: number | null;
  visibility: string;
  avatarFrame: AvatarFrame | null;
  botIdentities: BotIdentity[];
  soulSessions: SoulHolder[] | null;
  delivered: DeliveredFile[];
  reviews: string[];
}

export interface Gateway {
  kind: string;
  linked: boolean;
  conversations: string[];
}

export type ProfileLoad = { ok: true; profile: AgentProfile } | { ok: false; failure: Failure };

const switchStates: readonly SwitchState[] = ["inherit", "on", "off", "invalid"];

const replyKeys: ReadonlyMap<string, MessageKey> = new Map([
  ["mention", "agents.reply.mention"],
  ["channels", "agents.reply.channels"],
  ["never", "agents.reply.never"],
]);

export const replyRules: readonly string[] = [...replyKeys.keys()];

function switchOf(row: Row, key: string): SwitchState | null {
  const value = text(row, key);
  return switchStates.find((state) => state === value) ?? null;
}

export function parseAgentProfile(json: string): AgentProfile | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const name = text(decoded, "name");
  const contextDelta = switchOf(decoded, "contextDelta");
  const stablePrefix = switchOf(decoded, "stablePrefix");
  const accountFallback = switchOf(decoded, "accountFallback");
  if (name === "" || contextDelta === null || stablePrefix === null || accountFallback === null) {
    return null;
  }
  return {
    name,
    description: text(decoded, "description"),
    color: text(decoded, "color"),
    avatar: text(decoded, "avatar"),
    language: text(decoded, "language"),
    tags: textList(decoded, "tags"),
    backend: text(decoded, "backend"),
    model: text(decoded, "model"),
    host: text(decoded, "host"),
    account: text(decoded, "account"),
    accountFallback,
    fallbackVendor: text(decoded, "fallbackVendor"),
    fallbackModel: text(decoded, "fallbackModel"),
    sessionCostBudget: positiveNumber(decoded, "sessionCostBudget"),
    isDefault: decoded.default === true,
    soul: text(decoded, "soul"),
    reply: text(decoded, "reply"),
    channels: textList(decoded, "channels"),
    tokens: flagsOf(decoded, "tokens"),
    contextDelta,
    stablePrefix,
    createdAt: text(decoded, "createdAt"),
    sessionCount: optionalCount(decoded, "sessionCount"),
    memoryCount: optionalCount(decoded, "memoryCount"),
    visibility: text(decoded, "visibility"),
    avatarFrame: parseFrame(decoded, "avatarFrame"),
    botIdentities: botIdentitiesOf(decoded.botIdentities),
    soulSessions: Array.isArray(decoded.soulSessions) ? holdersOf(decoded.soulSessions) : null,
    delivered: deliveredOf(decoded.delivered),
    reviews: textList(decoded, "reviews"),
  };
}

function holdersOf(value: readonly unknown[]): SoulHolder[] {
  return value.filter(isRow).flatMap((row) => {
    const name = text(row, "name");
    return name === "" ? [] : [{ name, title: text(row, "title") || name }];
  });
}

function deliveredOf(value: unknown): DeliveredFile[] {
  const rows = Array.isArray(value) ? value.filter(isRow) : [];
  return rows.flatMap((row) => {
    const path = text(row, "path");
    return path === ""
      ? []
      : [
          {
            path,
            source: text(row, "source"),
            includes: textList(row, "includes"),
            readers: textList(row, "readers"),
            servers: optionalCount(row, "servers"),
            permission: text(row, "permission"),
          },
        ];
  });
}

export function soulHoldersOf(
  profile: Pick<AgentProfile, "name" | "soulSessions">,
  sessions: readonly Session[],
): SoulHolder[] {
  return (
    profile.soulSessions ??
    sessions
      .filter((session) => session.agent === profile.name)
      .map((session) => ({ name: session.name, title: titleOf(session) }))
  );
}

function botIdentitiesOf(value: unknown): BotIdentity[] {
  const rows = Array.isArray(value) ? value.filter(isRow) : [];
  return rows.flatMap((row) => {
    const gateway = text(row, "gateway");
    return gateway === ""
      ? []
      : [
          {
            gateway,
            handle: text(row, "handle"),
            push: row.push === true,
            renamesPerHour: optionalCount(row, "renamesPerHour"),
            place: text(row, "place"),
          },
        ];
  });
}

export function gatewaysOf(profile: AgentProfile, kinds: readonly string[] = []): Gateway[] {
  return [...new Set([...kinds, ...Object.keys(profile.tokens)])].sort().map((kind) => ({
    kind,
    linked: profile.tokens[kind] === true,
    conversations: profile.channels.flatMap((channel) => conversationOf(channel, kind)),
  }));
}

export function gatewayLabel(kind: string): string {
  return capitalized(kind);
}

function conversationOf(channel: string, kind: string): string[] {
  const separator = channel.indexOf(":");
  if (separator < 0 || channel.slice(0, separator) !== kind) {
    return [];
  }
  return [channel.slice(separator + 1)];
}

export function replyKey(rule: string): MessageKey | null {
  return replyKeys.get(rule) ?? null;
}

export function replyLabel(rule: string, translate: (key: MessageKey) => string): string {
  const key = replyKey(rule);
  return key === null ? rule : translate(key);
}

export function agentSessions(sessions: readonly Session[], name: string): Session[] {
  return sessions.filter((session) => session.agent === name);
}

const agentShowVerb = family("agent").read("show", parseAgentProfile, {
  json: true,
  params: { name: textParam(true) },
});

export async function loadAgentProfile(name: string, language: Language): Promise<ProfileLoad> {
  const reading = await read(agentShowVerb, { name }, language);
  return reading.ok ? { ok: true, profile: reading.value } : reading;
}
