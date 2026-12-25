import type { Language, MessageKey, Translate } from "../i18n";
import type { Hue } from "../lib/ui/hue";
import { callOf, type VerbCall } from "../verbs/call";
import {
  agentFieldVerbs,
  agentRename,
  agentSetBudget,
  agentSetDefault,
  agentSetReply,
} from "../verbs/catalog";
import { agentNameProblem, slugAgentName } from "./agentName";
import type { AgentProfile, SwitchState } from "./agentProfile";
import { type AgentWrite, writeAgent } from "./agentWrite";
import { detailOrNoDetail, failureLead } from "./failure";
import { parseAmountInput } from "./format";

export type AgentField = keyof typeof agentFieldVerbs;

export type AgentEdit =
  | { kind: "rename"; to: string }
  | { kind: "field"; field: AgentField; value: string }
  | { kind: "reply"; rule: string }
  | { kind: "budget"; sessionCost: number }
  | { kind: "default"; on: boolean };

export interface AgentValues {
  name: string;
  description: string;
  color: string;
  avatar: string;
  language: string;
  tags: string;
  model: string;
  host: string;
  account: string;
  accountFallback: SwitchState;
  fallbackModel: string;
  sessionCost: string;
  isDefault: boolean;
  reply: string;
}

const fieldKeys: readonly AgentField[] = Object.keys(agentFieldVerbs) as AgentField[];
const lineBreak = /[\r\n]/;
const whitespace = /\s/;

export function tagList(raw: string): string[] {
  return raw
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
}

function normalized(field: AgentField, raw: string): string {
  return field === "tags" ? tagList(raw).join(",") : raw.trim();
}

export function valuesOf(profile: AgentProfile): AgentValues {
  return {
    name: profile.name,
    description: profile.description,
    color: profile.color,
    avatar: profile.avatar,
    language: profile.language,
    tags: profile.tags.join(", "),
    model: profile.model,
    host: profile.host,
    account: profile.account,
    accountFallback: profile.accountFallback,
    fallbackModel: profile.fallbackModel,
    sessionCost: budgetInput(profile),
    isDefault: profile.isDefault,
    reply: profile.reply,
  };
}

export function budgetInput(profile: AgentProfile): string {
  return profile.sessionCostBudget === 0 ? "" : String(profile.sessionCostBudget);
}

export interface BotDrafts {
  persona: string;
  account: string;
  budget: string;
}

export function botDraftsOf(profile: AgentProfile): BotDrafts {
  return { persona: profile.soul, account: profile.account, budget: budgetInput(profile) };
}

export function followBotDrafts(
  drafts: BotDrafts,
  followed: AgentProfile,
  next: AgentProfile,
): BotDrafts {
  const fresh = botDraftsOf(next);
  if (followed.name !== next.name) {
    return fresh;
  }
  const shown = botDraftsOf(followed);
  const follow = (field: keyof BotDrafts) =>
    drafts[field] === shown[field] ? fresh[field] : drafts[field];
  return { persona: follow("persona"), account: follow("account"), budget: follow("budget") };
}

export function personaToSave(profile: AgentProfile, draft: string): string | null {
  const persona = draft.trim();
  return persona === profile.soul.trim() ? null : persona;
}

export function engineValuesOf(profile: AgentProfile): Record<EngineField, string> {
  return {
    model: profile.model,
    fallbackModel: profile.fallbackModel,
    host: profile.host,
    budget: budgetInput(profile),
  };
}

export function engineVendorOf(profile: AgentProfile, field: EngineField): string {
  if (field === "model") {
    return profile.backend;
  }
  return field === "fallbackModel" ? profile.fallbackVendor : "";
}

export type AgentWriteFailure = Exclude<AgentWrite, { ok: true }>;

export function refusalMessage(failure: AgentWriteFailure, translate: Translate): string {
  return "refused" in failure
    ? detailOrNoDetail(failure.refused, translate)
    : failureLead(failure.failure, translate);
}

export function sessionCostOf(raw: string): number | null {
  if (raw.trim() === "") {
    return 0;
  }
  const dollars = parseAmountInput(raw);
  return dollars !== null && dollars >= 0 ? dollars : null;
}

export function agentEdits(profile: AgentProfile, values: AgentValues): AgentEdit[] {
  const saved = valuesOf(profile);
  const edits: AgentEdit[] = [];
  for (const field of fieldKeys) {
    const value = normalized(field, values[field]);
    if (value !== normalized(field, saved[field])) {
      edits.push({ kind: "field", field, value });
    }
  }
  const sessionCost = sessionCostOf(values.sessionCost);
  if (sessionCost !== null && sessionCost !== profile.sessionCostBudget) {
    edits.push({ kind: "budget", sessionCost });
  }
  if (values.isDefault !== profile.isDefault) {
    edits.push({ kind: "default", on: values.isDefault });
  }
  if (values.reply !== profile.reply) {
    edits.push({ kind: "reply", rule: values.reply });
  }
  const rename = renameOf(profile, values.name);
  if (rename !== null) {
    edits.push({ kind: "rename", to: rename });
  }
  return edits;
}

function renameOf(profile: AgentProfile, typed: string): string | null {
  if (typed.trim() === profile.name) {
    return null;
  }
  const slug = slugAgentName(typed);
  return slug === "" || slug === profile.name ? null : slug;
}

export function valueProblems(values: AgentValues, otherNames: readonly string[]): MessageKey[] {
  const problems: MessageKey[] = [];
  const nameProblem = agentNameProblem(values.name, otherNames);
  if (nameProblem === "empty") {
    problems.push("agents.problem.nameEmpty");
  } else if (nameProblem === "invalid") {
    problems.push("agents.create.nameInvalid");
  } else if (nameProblem === "taken") {
    problems.push("agents.create.nameTaken");
  }
  if (lineBreak.test(values.description)) {
    problems.push("agents.problem.description");
  }
  if (values.color.trim() !== "" && agentHue(values.color.trim()) === undefined) {
    problems.push("agents.problem.color");
  }
  if (whitespace.test(values.avatar.trim())) {
    problems.push("agents.problem.avatar");
  }
  if (sessionCostOf(values.sessionCost) === null) {
    problems.push("agents.problem.budget");
  }
  return problems;
}

const presetHues = new Map<string, Hue>([
  ["#fca5a5", "rose"],
  ["#fdba74", "amber"],
  ["#5eead4", "teal"],
  ["#f0abfc", "fuchsia"],
]);

export const colorPresets: readonly string[] = [...presetHues.keys()];

export function agentHue(color: string): Hue | undefined {
  return presetHues.get(color.toLowerCase());
}

export interface TakenColor {
  color: string;
  owner: string;
}

export function sameColor(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

export function takenColors(
  agents: readonly { name: string; color: string }[],
  self: string,
): TakenColor[] {
  const taken: TakenColor[] = [];
  for (const agent of agents) {
    if (agent.name === self || agent.color === "") {
      continue;
    }
    if (!taken.some((swatch) => sameColor(swatch.color, agent.color))) {
      taken.push({ color: agent.color, owner: agent.name });
    }
  }
  return taken;
}

export function colorChoices(taken: readonly TakenColor[], own = ""): string[] {
  return colorPresets.filter(
    (color) => sameColor(color, own) || !taken.some((swatch) => sameColor(swatch.color, color)),
  );
}

export type EngineField = "model" | "fallbackModel" | "host" | "budget";

export type EditableField = EngineField | "account";

export function engineEdit(
  profile: AgentProfile,
  field: EditableField,
  raw: string,
): AgentEdit | null {
  if (field === "budget") {
    const sessionCost = sessionCostOf(raw);
    return sessionCost === null || sessionCost === profile.sessionCostBudget
      ? null
      : { kind: "budget", sessionCost };
  }
  const value = raw.trim();
  return value === valuesOf(profile)[field] ? null : { kind: "field", field, value };
}

const fallbackClearingWords = ["", "inherit", "off", "0", "false", "no"];

export function clearsFallbackModel(raw: string): boolean {
  return fallbackClearingWords.includes(raw.trim().toLocaleLowerCase("en"));
}

export function colorEdits(color: string): AgentEdit[] {
  return color === "" ? [] : [{ kind: "field", field: "color", value: color }];
}

export function modelEdits(model: string): AgentEdit[] {
  const value = model.trim();
  return value === "" ? [] : [{ kind: "field", field: "model", value }];
}

export function copyEdits(source: AgentProfile): AgentEdit[] {
  const copies: AgentEdit[] = [];
  const copied: AgentField[] = [
    "description",
    "color",
    "avatar",
    "language",
    "model",
    "account",
    "fallbackModel",
  ];
  for (const field of copied) {
    const value = valuesOf(source)[field];
    if (value !== "" && (field !== "color" || agentHue(value) !== undefined)) {
      copies.push({ kind: "field", field, value });
    }
  }
  if (source.accountFallback === "on" || source.accountFallback === "off") {
    copies.push({ kind: "field", field: "accountFallback", value: source.accountFallback });
  }
  if (source.sessionCostBudget > 0) {
    copies.push({ kind: "budget", sessionCost: source.sessionCostBudget });
  }
  if (source.reply !== "") {
    copies.push({ kind: "reply", rule: source.reply });
  }
  return copies;
}

export async function saveAgentEdits(
  name: string,
  edits: readonly AgentEdit[],
  language: Language,
): Promise<AgentWrite> {
  for (const edit of edits) {
    const outcome = await writeAgent(editCall(name, edit), language);
    if (!outcome.ok) {
      return outcome;
    }
  }
  return { ok: true };
}

export function editCall(name: string, edit: AgentEdit): VerbCall {
  switch (edit.kind) {
    case "rename":
      return callOf(agentRename, { name, "new-name": edit.to });
    case "field":
      return callOf(agentFieldVerbs[edit.field], { name, value: edit.value });
    case "reply":
      return callOf(agentSetReply, { name, rule: edit.rule });
    case "budget":
      return callOf(agentSetBudget, { name, "session-cost": edit.sessionCost });
    case "default":
      return callOf(agentSetDefault, edit.on ? { name } : {});
  }
}
