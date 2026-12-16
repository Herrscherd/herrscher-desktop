import type { Translate } from "../i18n";
import { copyEdits, editArgv } from "./agentFields";
import { agentNameProblem, slugAgentName } from "./agentName";
import type { AgentProfile } from "./agentProfile";
import { checkReady, type KindCheck, stateLook } from "./health";
import { vendorLabel } from "./vendors";
import { decodeJson, isRow, text } from "./wire";

const noHostsReply = "null";

export interface AgentDraft {
  name: string;
  soul: string;
  backend: string;
  host: string;
}

export function canCreateAgent(draft: AgentDraft, taken: readonly string[]): boolean {
  return agentNameProblem(draft.name, taken) === null;
}

export function backendOptionLabel(kind: KindCheck, translate: Translate): string {
  const name = vendorLabel(kind.name, translate);
  return checkReady(kind.state)
    ? name
    : translate("agents.create.backendOption", {
        name,
        state: translate(stateLook(kind.state).key),
      });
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
  if (source.host !== "") {
    create.push(`--host=${source.host}`);
  }
  if (source.tags.length > 0) {
    create.push(`--tags=${source.tags.join(",")}`);
  }
  const followUps = copyEdits(source).map((edit) => editArgv(slug, edit));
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
