import type { Translate } from "../i18n";
import { callOf, type VerbCall } from "../verbs/call";
import { agentCreate } from "../verbs/catalog";
import { family } from "../verbs/declare";
import { copyEdits, editCall } from "./agentFields";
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

function orUndefined(value: string): string | undefined {
  return value === "" ? undefined : value;
}

export function agentCreateCall(draft: AgentDraft): VerbCall {
  return callOf(agentCreate, {
    name: slugAgentName(draft.name),
    soul: orUndefined(draft.soul.trim()),
    backend: orUndefined(draft.backend),
    host: orUndefined(draft.host),
  });
}

export interface DuplicatePlan {
  create: VerbCall;
  followUps: VerbCall[];
}

export function duplicateAgentPlan(source: AgentProfile, name: string): DuplicatePlan {
  const slug = slugAgentName(name);
  const create = callOf(agentCreate, {
    name: slug,
    soul: orUndefined(source.soul),
    backend: orUndefined(source.backend),
    host: orUndefined(source.host),
    tags: source.tags.length > 0 ? source.tags : undefined,
  });
  const followUps = copyEdits(source).map((edit) => editCall(slug, edit));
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

export const hostNamesVerb = family("host").read("list", parseHostNames, { json: true });
