import { type PluginCall, pluginCall, spacedLine } from "../verbs/call";
import { slugAgentName } from "./agentName";
import { type AgentStudio, botPaths } from "./agentStudio";
import {
  decodeJson,
  instant,
  isRow,
  optionalCount,
  positiveNumber,
  type Row,
  text,
  textList,
} from "./wire";

const partKinds = ["plain", "strong", "code"] as const;

export interface TextPart {
  text: string;
  kind: (typeof partKinds)[number];
}

export interface BotChoice {
  value: string;
  label: string;
}

const statusTones = ["ok", "warn", "err", "idle"] as const;

export type StatusTone = (typeof statusTones)[number];

export interface BotStatus extends BotChoice {
  tone: StatusTone;
}

export interface BotBanner {
  image: string;
  width: number;
  height: number;
}

export interface BotProfile {
  inheritsImage: boolean;
  banner: BotBanner | null;
  about: string;
  nickname: string;
}

export interface BotPresence {
  status: string;
  statuses: BotStatus[];
  activity: string;
  activities: BotChoice[];
  activityText: string;
  showsSession: boolean;
  session: string;
}

export interface BotIntent {
  name: string;
  granted: boolean;
}

export interface BotApplication {
  id: string;
  token: string;
  store: string;
  inviteUrl: string;
  intents: BotIntent[];
}

export interface BotApprover {
  name: string;
  scope: string;
}

export const unknownRules = ["ignore", "read"] as const;

export type UnknownRule = (typeof unknownRules)[number];

export interface BotAccess {
  roles: string[];
  rolesScope: string;
  approvers: BotApprover[];
  unknown: UnknownRule;
}

export interface BotPlace {
  name: string;
  trigger: string;
  who: string;
  reply: string;
  answers: boolean;
}

export interface BotCommand {
  name: string;
  description: TextPart[];
}

export interface BotCommands {
  registered: boolean;
  items: BotCommand[];
}

export interface BotLimits {
  perMinute: number | null;
  messageLength: number | null;
  sensitiveWaits: boolean;
}

export interface BotPermission {
  name: string;
  granted: boolean;
  consequence: string;
}

export interface BotEvent {
  at: number;
  parts: TextPart[];
}

export interface AgentBot {
  gateway: string;
  handle: string;
  server: string;
  active: boolean;
  connectedAt: number | null;
  latencyMs: number | null;
  profile: BotProfile | null;
  presence: BotPresence | null;
  application: BotApplication | null;
  access: BotAccess | null;
  places: BotPlace[];
  commands: BotCommands | null;
  limits: BotLimits | null;
  permissions: BotPermission[];
  events: BotEvent[];
}

export interface BotSettings {
  active: string;
  "inherit-image": string;
  banner: string;
  about: string;
  nickname: string;
  status: string;
  activity: string;
  "activity-text": string;
  "show-session": string;
  unknown: string;
  "per-minute": string;
}

export type BotSetting = keyof BotSettings;
export type BotChanges = Partial<BotSettings>;

export const flag = (on: boolean): string => (on ? "on" : "off");

function memberOf<T extends string>(members: readonly T[], value: string, fallback: T): T {
  return members.find((member) => member === value) ?? fallback;
}

function rows<T>(row: Row, key: string, parse: (row: Row) => T | null): T[] {
  const value = row[key];
  return Array.isArray(value)
    ? value
        .filter(isRow)
        .map(parse)
        .filter((item): item is T => item !== null)
    : [];
}

function section<T>(row: Row, key: string, parse: (row: Row) => T): T | null {
  const value = row[key];
  return isRow(value) ? parse(value) : null;
}

function named<T>(row: Row, build: (name: string) => T): T | null {
  const name = text(row, "name");
  return name === "" ? null : build(name);
}

function partsOf(row: Row, key: string): TextPart[] {
  return rows(row, key, (part) => ({
    text: text(part, "text"),
    kind: memberOf(partKinds, text(part, "kind"), "plain"),
  }));
}

function choice(row: Row): BotChoice | null {
  const value = text(row, "value");
  return value === "" ? null : { value, label: text(row, "label") || value };
}

function statusChoice(row: Row): BotStatus | null {
  const base = choice(row);
  return base === null ? null : { ...base, tone: memberOf(statusTones, text(row, "tone"), "idle") };
}

function banner(row: Row): BotBanner | null {
  const data = text(row, "data");
  return data === ""
    ? null
    : {
        image: `data:image/${text(row, "format") || "png"};base64,${data}`,
        width: positiveNumber(row, "width"),
        height: positiveNumber(row, "height"),
      };
}

const maskedShape = /^[^•]{0,4}•+[^•]{0,4}$/;

function maskedToken(token: string): string {
  return token === "" || maskedShape.test(token) ? token : "••••••";
}

export function parseAgentBot(json: string): AgentBot | null {
  const row = decodeJson(json);
  if (!isRow(row) || text(row, "gateway") === "") {
    return null;
  }
  return {
    gateway: text(row, "gateway"),
    handle: text(row, "handle"),
    server: text(row, "server"),
    active: row.active === true,
    connectedAt: instant(row, "connectedAt"),
    latencyMs: optionalCount(row, "latencyMs"),
    profile: section(row, "profile", (profile) => ({
      inheritsImage: profile.inheritsImage === true,
      banner: section(profile, "banner", banner),
      about: text(profile, "about"),
      nickname: text(profile, "nickname"),
    })),
    presence: section(row, "presence", (presence) => ({
      status: text(presence, "status"),
      statuses: rows(presence, "statuses", statusChoice),
      activity: text(presence, "activity"),
      activities: rows(presence, "activities", choice),
      activityText: text(presence, "activityText"),
      showsSession: presence.showsSession === true,
      session: text(presence, "session"),
    })),
    application: section(row, "application", (application) => ({
      id: text(application, "id"),
      token: maskedToken(text(application, "token")),
      store: text(application, "store"),
      inviteUrl: text(application, "inviteUrl"),
      intents: rows(application, "intents", (intent) =>
        named(intent, (name) => ({ name, granted: intent.granted === true })),
      ),
    })),
    access: section(row, "access", (access) => ({
      roles: textList(access, "roles"),
      rolesScope: text(access, "rolesScope"),
      approvers: rows(access, "approvers", (approver) =>
        named(approver, (name) => ({ name, scope: text(approver, "scope") })),
      ),
      unknown: memberOf(unknownRules, text(access, "unknown"), "ignore"),
    })),
    places: rows(row, "places", (place) =>
      named(place, (name) => ({
        name,
        trigger: text(place, "trigger"),
        who: text(place, "who"),
        reply: text(place, "reply"),
        answers: place.answers !== false,
      })),
    ),
    commands: section(row, "commands", (commands) => ({
      registered: commands.registered === true,
      items: rows(commands, "items", (command) =>
        named(command, (name) => ({ name, description: partsOf(command, "description") })),
      ),
    })),
    limits: section(row, "limits", (limits) => ({
      perMinute: optionalCount(limits, "perMinute"),
      messageLength: optionalCount(limits, "messageLength"),
      sensitiveWaits: limits.sensitiveWaits === true,
    })),
    permissions: rows(row, "permissions", (permission) =>
      named(permission, (name) => ({
        name,
        granted: permission.granted === true,
        consequence: text(permission, "consequence"),
      })),
    ),
    events: rows(row, "events", (event) => {
      const at = instant(event, "at");
      return at === null ? null : { at, parts: partsOf(event, "parts") };
    }),
  };
}

export function settingsOf(bot: AgentBot): BotSettings {
  return {
    active: flag(bot.active),
    "inherit-image": flag(bot.profile?.inheritsImage ?? false),
    banner: "",
    about: bot.profile?.about ?? "",
    nickname: bot.profile?.nickname ?? "",
    status: bot.presence?.status ?? "",
    activity: bot.presence?.activity ?? "",
    "activity-text": bot.presence?.activityText ?? "",
    "show-session": flag(bot.presence?.showsSession ?? false),
    unknown: bot.access?.unknown ?? "",
    "per-minute": String(bot.limits?.perMinute ?? ""),
  };
}

export function pendingChanges(saved: BotSettings, changes: BotChanges): BotChanges {
  return Object.fromEntries(
    Object.entries(changes).filter(([key, value]) => value !== saved[key as BotSetting]),
  );
}

export type BotProblem = "agents.bots.rateProblem";

export function problemOf(changes: BotChanges): BotProblem | null {
  const rate = changes["per-minute"];
  return rate === undefined || /^[1-9]\d{0,3}$/.test(rate) ? null : "agents.bots.rateProblem";
}

export function botShowCall(name: string, gateway: string): PluginCall {
  return pluginCall(botPaths.showBot, { name, gateway }, true);
}

export function botSetCall(name: string, gateway: string, changes: BotChanges): PluginCall {
  return pluginCall(botPaths.writeBot, { name, gateway, ...changes }, false);
}

export function botPlaceCall(name: string, gateway: string, place: string): PluginCall {
  return pluginCall(botPaths.placeBot, { name, gateway, place }, false);
}

function botLine(
  studio: AgentStudio,
  path: readonly string[],
  name: string,
  gateway: string,
  changes: BotChanges,
): string {
  const bot = { name: slugAgentName(name), gateway };
  return studio.positionalBot
    ? spacedLine([...path, ...Object.values(bot)], changes)
    : spacedLine(path, changes, bot);
}

export function botSetLine(
  studio: AgentStudio,
  bot: AgentBot,
  name: string,
  changes: BotChanges,
): string {
  const shown = Object.keys(changes).length > 0 ? changes : unchangedSample(bot);
  return botLine(studio, botPaths.writeBot, name, bot.gateway, shown);
}

function unchangedSample(bot: AgentBot): BotChanges {
  return bot.presence === null ? { active: flag(bot.active) } : { status: bot.presence.status };
}

export function botTokenLine(studio: AgentStudio, name: string, gateway: string): string {
  return botLine(studio, botPaths.replaceToken, name, gateway, {});
}
