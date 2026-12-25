import type { Failure } from "../daemon";
import type { Language, MessageKey } from "../i18n";
import { read } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import type { Session } from "./sessions";
import { decodeJson, isRow, positiveNumber, type Row, text, textList } from "./wire";

export type SwitchState = "inherit" | "on" | "off" | "invalid";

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
  };
}

function flagsOf(row: Row, key: string): Record<string, boolean> {
  const value = row[key];
  if (!isRow(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(([, flag]) => typeof flag === "boolean"),
  ) as Record<string, boolean>;
}

export function gatewaysOf(profile: AgentProfile, kinds: readonly string[] = []): Gateway[] {
  return [...new Set([...kinds, ...Object.keys(profile.tokens)])].sort().map((kind) => ({
    kind,
    linked: profile.tokens[kind] === true,
    conversations: profile.channels.flatMap((channel) => conversationOf(channel, kind)),
  }));
}

export function gatewayLabel(kind: string): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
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
