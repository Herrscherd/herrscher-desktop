import { type Failure, runCommand } from "../daemon";
import type { Language, MessageKey } from "../i18n";
import type { Session } from "./sessions";
import { decodeJson, isRow, type Row, text, textList } from "./wire";

export type SwitchState = "inherit" | "on" | "off" | "invalid";

export interface AgentProfile {
  name: string;
  tags: string[];
  backend: string;
  soul: string;
  reply: string;
  contextDelta: SwitchState;
  stablePrefix: SwitchState;
}

export type ProfileLoad = { ok: true; profile: AgentProfile } | { ok: false; failure: Failure };

const switchStates: readonly SwitchState[] = ["inherit", "on", "off", "invalid"];

const replyKeys: ReadonlyMap<string, MessageKey> = new Map([
  ["mention", "agents.reply.mention"],
  ["channels", "agents.reply.channels"],
  ["never", "agents.reply.never"],
]);

export const switchKeys: Record<SwitchState, MessageKey> = {
  inherit: "agents.switch.inherit",
  on: "agents.switch.on",
  off: "agents.switch.off",
  invalid: "agents.switch.invalid",
};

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
  if (name === "" || contextDelta === null || stablePrefix === null) {
    return null;
  }
  return {
    name,
    tags: textList(decoded, "tags"),
    backend: text(decoded, "backend"),
    soul: text(decoded, "soul"),
    reply: text(decoded, "reply"),
    contextDelta,
    stablePrefix,
  };
}

export function replyKey(rule: string): MessageKey | null {
  return replyKeys.get(rule) ?? null;
}

export function agentSessions(sessions: readonly Session[], name: string): Session[] {
  return sessions.filter((session) => session.agent === name);
}

export async function loadAgentProfile(name: string, language: Language): Promise<ProfileLoad> {
  const outcome = await runCommand(["agent", "show", `--name=${name}`, "--json"], language);
  if (!outcome.ok) {
    return { ok: false, failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { ok: false, failure: { code: "service_refused", detail: outcome.reply.reason } };
  }
  const profile = parseAgentProfile(outcome.reply.text);
  return profile === null
    ? { ok: false, failure: { code: "reply_unreadable", detail: "agent show" } }
    : { ok: true, profile };
}
