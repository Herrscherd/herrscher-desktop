import { type PluginCall, pluginCall } from "../verbs/call";
import type { AgentProfile } from "./agentProfile";
import { botPaths } from "./agentStudio";
import { decodeJson, isRow, optionalCount, positiveNumber, type Row, text, textList } from "./wire";

export const audiences = ["mentions", "replies", "private"] as const;
export type Audience = (typeof audiences)[number];

export const abilities = ["code", "memory", "session"] as const;
export type Ability = (typeof abilities)[number];

export const duoMoments = ["turn", "pr", "request"] as const;
export type DuoMoment = (typeof duoMoments)[number];

export interface ListedBot {
  agent: string;
  gateway: string;
  handle: string;
  place: string;
  active: boolean;
  readOnly: boolean;
  validated: boolean;
  answers: number | null;
  pending: number;
  vendor: string;
  model: string;
  account: string;
  persona: string;
  roles: string[];
  answersTo: Audience[] | null;
  can: Ability[] | null;
  hourly: number | null;
  daily: number | null;
  profile: AgentProfile | null;
}

export interface ListedBots {
  bots: ListedBot[];
  moment: DuoMoment | null;
}

export interface BotRules {
  active?: string;
  "answers-to"?: string;
  can?: string;
  hourly?: string;
  daily?: string;
}

function membersOf<T extends string>(row: Row, key: string, members: readonly T[]): T[] | null {
  if (!Array.isArray(row[key])) {
    return null;
  }
  const listed = textList(row, key);
  return members.filter((member) => listed.includes(member));
}

function listedBot(row: Row): ListedBot | null {
  const agent = text(row, "agent");
  const gateway = text(row, "gateway");
  if (agent === "" || gateway === "") {
    return null;
  }
  return {
    agent,
    gateway,
    handle: text(row, "handle"),
    place: text(row, "place"),
    active: row.active === true,
    readOnly: row.readOnly === true,
    validated: row.validated === true,
    answers: optionalCount(row, "answers"),
    pending: optionalCount(row, "pending") ?? 0,
    vendor: text(row, "vendor"),
    model: text(row, "model"),
    account: text(row, "account"),
    persona: text(row, "persona"),
    roles: textList(row, "roles"),
    answersTo: membersOf(row, "answersTo", audiences),
    can: membersOf(row, "can", abilities),
    hourly: optionalCount(row, "hourly"),
    daily: positiveNumber(row, "daily") || null,
    profile: null,
  };
}

export function parseBotList(json: string): ListedBots | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.bots)) {
    return null;
  }
  const bots = decoded.bots.map((row) => (isRow(row) ? listedBot(row) : null));
  if (!bots.every((bot) => bot !== null)) {
    return null;
  }
  const when = isRow(decoded.duo) ? text(decoded.duo, "when") : "";
  return { bots, moment: duoMoments.find((moment) => moment === when) ?? null };
}

export function botKey(bot: Pick<ListedBot, "agent" | "gateway" | "handle">): string {
  return JSON.stringify([bot.agent, bot.gateway, bot.handle]);
}

export function botName(bot: Pick<ListedBot, "agent" | "handle">): string {
  return bot.handle === "" ? bot.agent : `@${bot.handle}`;
}

export function toggled<T extends string>(
  members: readonly T[],
  chosen: readonly T[],
  member: T,
): T[] {
  return members.filter((other) => chosen.includes(other) !== (other === member));
}

const firstNumber = /^[^\d-]*(\d+(?:[.,]\d+)?)/;
const mostHourly = 9999;

function typedNumber(typed: string): number | null {
  const figure = firstNumber.exec(typed)?.[1];
  return figure === undefined ? null : Number(figure.replace(",", "."));
}

export function parseHourly(typed: string): number | null {
  const count = typedNumber(typed);
  return count !== null && Number.isInteger(count) && count >= 1 && count <= mostHourly
    ? count
    : null;
}

export function parseDaily(typed: string): number | null {
  const cost = typedNumber(typed);
  return cost !== null && cost > 0 ? cost : null;
}

export const botListCall: PluginCall = pluginCall(botPaths.listBots, {}, true);

export function botRulesCall(
  bot: Pick<ListedBot, "agent" | "gateway">,
  rules: BotRules,
): PluginCall {
  return pluginCall(botPaths.writeBot, { name: bot.agent, gateway: bot.gateway, ...rules }, false);
}

export function duoCall(moment: DuoMoment): PluginCall {
  return pluginCall(botPaths.setDuo, { when: moment }, false);
}
