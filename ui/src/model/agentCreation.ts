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

export function slugAgentName(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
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

export function parseHostNames(json: string): string[] | null {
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
