import { callOf, displayLine, operandLine, type PluginCall, pluginCall } from "../verbs/call";
import { agentCreate, agentFieldVerbs, agentSetSoul } from "../verbs/catalog";
import { type AvatarFrame, frameParams, sameFrame } from "./avatarFrame";
import { bankImageOf } from "./avatarSource";
import { type DaemonVerb, verbAt } from "./commands";
import { contentCall } from "./galleryArgv";
import { decodeJson, isRow, optionalCount, positiveNumber, text, textList } from "./wire";

export const botPaths = {
  showBot: ["bot", "show"],
  writeBot: ["bot", "set"],
  placeBot: ["bot", "place"],
  replaceToken: ["bot", "token"],
  listBots: ["bot", "list"],
  setDuo: ["bot", "duo"],
} as const;

const paths = {
  ...botPaths,
  content: ["agent", "avatar", "content"],
  frame: ["agent", "avatar", "frame"],
  tries: ["agent", "avatar", "tries"],
  generate: ["agent", "avatar", "generate"],
  versions: ["agent", "avatar", "versions"],
  store: ["agent", "avatar", "store"],
  visibility: ["agent", "set-visibility"],
  botIdentity: ["agent", "set-bot-identity"],
  sharedSouls: ["soul", "shared"],
  soulTemplates: ["soul", "templates"],
  soulHistory: ["agent", "soul", "history"],
  soulWrite: ["agent", "soul", "write"],
  relaunch: ["session", "relaunch"],
  setBot: ["agent", "set-bot"],
} as const;

const bankOperations = ["list", "search", "content"];

export type StudioCapability = keyof typeof paths;

export interface AgentStudio {
  announced: ReadonlySet<StudioCapability>;
  banks: readonly string[];
  positionalAvatar: boolean;
  positionalSoul: boolean;
  positionalCreate: boolean;
  positionalBot: boolean;
}

export interface AvatarTries {
  prompt: string;
  agent: string;
  generator: string;
  cost: number;
  tries: string[];
}

export interface AvatarVersion {
  value: string;
  createdAt: string;
}

export interface SharedSoul {
  name: string;
  agents: number | null;
  soul: string;
}

export interface SoulVersion {
  soul: string;
  createdAt: string;
}

export interface SoulTemplate {
  name: string;
  soul: string;
  description: string;
  icon: string;
  tags: string[];
  starter: boolean;
}

export const bareStudio: AgentStudio = {
  announced: new Set(),
  banks: [],
  positionalAvatar: false,
  positionalSoul: false,
  positionalCreate: false,
  positionalBot: false,
};

function banksOf(verbs: readonly DaemonVerb[]): string[] {
  const families = [...new Set(verbs.map((verb) => verb.path[0] ?? ""))];
  return families.filter((family) =>
    bankOperations.every((operation) => verbAt(verbs, [family, operation]) !== null),
  );
}

function takesOperands(verbs: readonly DaemonVerb[], path: readonly string[]): boolean {
  return verbAt(verbs, path)?.params.some((param) => param.operand) ?? false;
}

export function studioOf(verbs: readonly DaemonVerb[]): AgentStudio {
  const capabilities = Object.keys(paths) as StudioCapability[];
  return {
    announced: new Set(
      capabilities.filter((capability) => verbAt(verbs, paths[capability]) !== null),
    ),
    banks: banksOf(verbs),
    positionalAvatar: takesOperands(verbs, agentFieldVerbs.avatar.path),
    positionalSoul: takesOperands(verbs, agentSetSoul.path),
    positionalCreate: takesOperands(verbs, agentCreate.path),
    positionalBot: takesOperands(verbs, botPaths.writeBot),
  };
}

export function avatarContentCall(
  studio: AgentStudio,
  avatar: string,
  frame: AvatarFrame | null,
): PluginCall | null {
  if (studio.announced.has("content")) {
    return pluginCall(
      paths.content,
      { value: avatar, ...(frame === null || sameFrame(frame, null) ? {} : frameParams(frame)) },
      true,
    );
  }
  const stored = bankImageOf(avatar);
  return stored === null ? null : contentCall(stored.address, stored.hash);
}

export function avatarFrameCall(name: string, frame: AvatarFrame): PluginCall {
  return pluginCall(paths.frame, { name, ...frameParams(frame) }, false);
}

export function avatarTriesCall(name: string): PluginCall {
  return pluginCall(paths.tries, { name }, true);
}

export function avatarGenerateCall(name: string, prompt: string, from: string | null): PluginCall {
  return pluginCall(paths.generate, { name, prompt, ...(from === null ? {} : { from }) }, true);
}

export function avatarVersionsCall(name: string): PluginCall {
  return pluginCall(paths.versions, { name }, true);
}

export function avatarStoreCall(name: string, file: string): PluginCall {
  return pluginCall(paths.store, { name, file }, true);
}

export function visibilityCall(name: string, value: string): PluginCall {
  return pluginCall(paths.visibility, { name, value }, false);
}

export function botIdentityCall(name: string, gateway: string, push: boolean): PluginCall {
  return pluginCall(paths.botIdentity, { name, gateway, value: push ? "on" : "off" }, false);
}

export function setBotCall(name: string, gateway: string): PluginCall {
  return pluginCall(paths.setBot, { name, gateway, value: "on" }, false);
}

export const sharedSoulsCall = pluginCall(paths.sharedSouls, {}, true);
export const soulTemplatesCall = pluginCall(paths.soulTemplates, {}, true);

export function setAvatarLine(studio: AgentStudio, name: string, avatar: string): string {
  return studio.positionalAvatar
    ? operandLine([...agentFieldVerbs.avatar.path, name, avatar])
    : displayLine(callOf(agentFieldVerbs.avatar, { name, value: avatar }));
}

export function setSoulLine(studio: AgentStudio, name: string): string {
  return studio.positionalSoul
    ? operandLine([...agentSetSoul.path, name])
    : displayLine(pluginCall(agentSetSoul.path, { name }, false));
}

export function soulHistoryCall(name: string): PluginCall {
  return pluginCall(paths.soulHistory, { name }, true);
}

export function soulWriteCall(prompt: string, soul: string): PluginCall {
  return pluginCall(paths.soulWrite, { prompt, ...(soul === "" ? {} : { soul }) }, true);
}

export function relaunchCall(session: string): PluginCall {
  return pluginCall(paths.relaunch, { name: session }, false);
}

export function parseTries(json: string): AvatarTries | null {
  const decoded = decodeJson(json);
  return isRow(decoded)
    ? {
        prompt: text(decoded, "prompt"),
        agent: text(decoded, "agent"),
        generator: text(decoded, "generator"),
        cost: positiveNumber(decoded, "cost"),
        tries: textList(decoded, "tries"),
      }
    : null;
}

function rowsOf<T>(json: string, parse: (row: Record<string, unknown>) => T | null): T[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const rows = decoded.map((row) => (isRow(row) ? parse(row) : null));
  return rows.includes(null) ? null : (rows as T[]);
}

export function parseVersions(json: string): AvatarVersion[] | null {
  return rowsOf(json, (row) => {
    const value = text(row, "value");
    return value === "" ? null : { value, createdAt: text(row, "createdAt") };
  });
}

export function parseStoredAvatar(json: string): string | null {
  const decoded = decodeJson(json);
  return isRow(decoded) ? text(decoded, "value") || null : null;
}

export function parseSharedSouls(json: string): SharedSoul[] | null {
  return rowsOf(json, (row) => {
    const name = text(row, "name");
    return name === ""
      ? null
      : { name, agents: optionalCount(row, "agents"), soul: text(row, "soul") };
  });
}

export function parseSoulHistory(json: string): SoulVersion[] | null {
  return rowsOf(json, (row) => {
    const soul = text(row, "soul");
    return soul === "" ? null : { soul, createdAt: text(row, "createdAt") };
  });
}

export function parseWrittenSoul(json: string): string | null {
  const decoded = decodeJson(json);
  return isRow(decoded) ? text(decoded, "soul") || null : null;
}

export function parseSoulTemplates(json: string): SoulTemplate[] | null {
  return rowsOf(json, (row) => {
    const name = text(row, "name");
    return name === ""
      ? null
      : {
          name,
          soul: text(row, "soul"),
          description: text(row, "description"),
          icon: text(row, "icon"),
          tags: textList(row, "tags"),
          starter: row.starter === true,
        };
  });
}

export function startingTemplates(
  templates: readonly SoulTemplate[],
  picked: string | null,
): SoulTemplate[] {
  return templates.filter((template) => template.starter || template.name === picked);
}

export function defaultTemplate(templates: readonly SoulTemplate[]): string | null {
  return templates.find((template) => template.starter && template.soul === "")?.name ?? null;
}
