import type { AgentProfile } from "./agentProfile";
import { setReplyArgv } from "./agentReply";
import { decodeJson, isRow, text } from "./wire";

export const agentBackends = ["claude", "codex", "cursor", "grok", "antigravity"] as const;

export interface AgentDraft {
  name: string;
  soul: string;
  backend: string;
  host: string;
}

export type NameProblem = "empty" | "invalid" | "taken";

const maxNameLength = 64;
const edgeSeparators = /^[-_]+|[-_]+$/g;
const noHostsReply = "null";

function lowerCaseLikeDaemon(raw: string): string {
  return Array.from(raw, (char) => Array.from(char.toLowerCase())[0] ?? "").join("");
}

export function slugAgentName(raw: string): string {
  const slug = lowerCaseLikeDaemon(raw.trim())
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(edgeSeparators, "");
  return slug.slice(0, maxNameLength).replace(edgeSeparators, "");
}

export function agentNameProblem(raw: string, taken: readonly string[]): NameProblem | null {
  if (raw.trim() === "") {
    return "empty";
  }
  const slug = slugAgentName(raw);
  if (slug === "") {
    return "invalid";
  }
  return taken.includes(slug) ? "taken" : null;
}

export function canCreateAgent(draft: AgentDraft, taken: readonly string[]): boolean {
  return agentNameProblem(draft.name, taken) === null;
}

export function agentCreateArgv(draft: AgentDraft): string[] {
  const argv = ["agent", "create", `--name=${slugAgentName(draft.name)}`];
  const soul = draft.soul.trim();
  if (soul !== "") {
    argv.push(`--soul=${soul}`);
  }
  if (draft.backend !== "") {
    argv.push(`--backend=${draft.backend}`);
  }
  if (draft.host !== "") {
    argv.push(`--host=${draft.host}`);
  }
  return argv;
}

export interface DuplicatePlan {
  create: string[];
  followUps: string[][];
}

export function duplicateAgentPlan(source: AgentProfile, name: string): DuplicatePlan {
  const slug = slugAgentName(name);
  const create = ["agent", "create", `--name=${slug}`];
  if (source.soul !== "") {
    create.push(`--soul=${source.soul}`);
  }
  if (source.backend !== "") {
    create.push(`--backend=${source.backend}`);
  }
  if (source.tags.length > 0) {
    create.push(`--tags=${source.tags.join(",")}`);
  }
  const followUps: string[][] = [];
  if (source.reply !== "") {
    followUps.push(setReplyArgv(slug, source.reply));
  }
  return { create, followUps };
}

export function parseHostNames(json: string): string[] | null {
  if (json.trim() === noHostsReply) {
    return [];
  }
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const names: string[] = [];
  for (const row of decoded) {
    if (!isRow(row)) {
      return null;
    }
    const name = text(row, "name");
    if (name === "") {
      return null;
    }
    names.push(name);
  }
  return names;
}
