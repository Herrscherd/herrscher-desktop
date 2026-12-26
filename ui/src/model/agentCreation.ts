import type { Failure } from "../daemon";
import type { Language, Translate } from "../i18n";
import {
  argvOfCall,
  callFailure,
  callOf,
  commandLine,
  type DaemonCall,
  operandLine,
  type VerbCall,
} from "../verbs/call";
import { agentCreate, mcpEnable } from "../verbs/catalog";
import { type AgentEdit, type AgentField, copyEdits, editCall } from "./agentFields";
import { agentNameProblem, slugAgentName } from "./agentName";
import type { AgentProfile } from "./agentProfile";
import { setBotCall } from "./agentStudio";
import { checkReady, identityLabel, type KindCheck, stateLook } from "./health";
import { type ModelOption, modelKey } from "./models";
import { shellQuote } from "./shellQuote";

export interface AgentDraft {
  name: string;
  soul: string;
  tags: readonly string[];
  backend: string;
  model: string;
  account: string;
  host: string;
  color: string;
  servers: readonly string[];
  gateway: string;
}

export const emptyAgentDraft: AgentDraft = {
  name: "",
  soul: "",
  tags: [],
  backend: "",
  model: "",
  account: "",
  host: "",
  color: "",
  servers: [],
  gateway: "",
};

export function canCreateAgent(draft: AgentDraft, taken: readonly string[]): boolean {
  return agentNameProblem(draft.name, taken) === null;
}

export function backendOptionLabel(kind: KindCheck, translate: Translate): string {
  const name = identityLabel(kind);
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

export interface AgentPlan {
  create: VerbCall;
  followUps: DaemonCall[];
}

function fieldEdit(field: AgentField, value: string): AgentEdit[] {
  return value === "" ? [] : [{ kind: "field", field, value }];
}

export function agentCreationPlan(draft: AgentDraft): AgentPlan {
  const name = slugAgentName(draft.name);
  const edits = [
    ...fieldEdit("color", draft.color),
    ...fieldEdit("model", draft.model),
    ...fieldEdit("account", draft.account),
  ];
  return {
    create: callOf(agentCreate, {
      name,
      tags: draft.tags.length > 0 ? [...draft.tags] : undefined,
      backend: orUndefined(draft.backend),
      host: orUndefined(draft.host),
      soul: orUndefined(draft.soul.trim()),
    }),
    followUps: [
      ...draft.servers.map((server) => callOf(mcpEnable, { name: server, agent: name })),
      ...edits.map((edit) => editCall(name, edit)),
      ...(draft.gateway === "" ? [] : [setBotCall(name, draft.gateway)]),
    ],
  };
}

export function planLine(plan: AgentPlan, positionalCreate: boolean): string {
  const [family = "", operation = "", name = "", ...rest] = argvOfCall(plan.create);
  const create = positionalCreate
    ? operandLine([family, operation, name.slice(name.indexOf("=") + 1), ...rest].map(shellQuote))
    : commandLine(plan.create);
  return [create, ...plan.followUps.map(commandLine)].join(" && ");
}

export interface PlanFailure {
  call: DaemonCall;
  failure: Failure;
}

export interface PlanOutcome {
  created: boolean;
  failures: PlanFailure[];
}

export async function runAgentPlan(plan: AgentPlan, language: Language): Promise<PlanOutcome> {
  const refused = await callFailure(plan.create, language);
  if (refused !== null) {
    return { created: false, failures: [{ call: plan.create, failure: refused }] };
  }
  const failures: PlanFailure[] = [];
  for (const call of plan.followUps) {
    const failure = await callFailure(call, language);
    if (failure !== null) {
      failures.push({ call, failure });
    }
  }
  return { created: true, failures };
}

export interface EngineOption {
  value: string;
  label: string;
  vendor: string;
  model: string;
  disabled: boolean;
}

export function engineKey(vendor: string, model: string): string {
  return vendor === "" ? "" : modelKey({ vendor, id: model });
}

export function engineOptions(
  kinds: readonly KindCheck[],
  models: readonly ModelOption[],
  translate: Translate,
): EngineOption[] {
  const engines = kinds.flatMap((kind) => {
    const disabled = !checkReady(kind.state);
    const alone = { vendor: kind.name, model: "", label: backendOptionLabel(kind, translate) };
    const served = models
      .filter((model) => model.vendor === kind.name)
      .map((model) => ({
        vendor: kind.name,
        model: model.id,
        label: translate("agents.create.engine", {
          vendor: identityLabel(kind),
          model: model.label,
        }),
      }));
    return [alone, ...served].map((engine) => ({
      ...engine,
      disabled,
      value: engineKey(engine.vendor, engine.model),
    }));
  });
  const standard = translate("agents.create.backendDefault");
  return [{ value: "", label: standard, vendor: "", model: "", disabled: false }, ...engines];
}

export function duplicateAgentPlan(source: AgentProfile, name: string): AgentPlan {
  const slug = slugAgentName(name);
  const create = callOf(agentCreate, {
    name: slug,
    tags: source.tags.length > 0 ? source.tags : undefined,
    backend: orUndefined(source.backend),
    host: orUndefined(source.host),
    soul: orUndefined(source.soul),
  });
  const followUps = copyEdits(source).map((edit) => editCall(slug, edit));
  return { create, followUps };
}
