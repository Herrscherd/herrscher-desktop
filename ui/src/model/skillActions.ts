import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, pluginAct, read } from "../verbs/call";
import {
  skillAccept,
  skillCreate,
  skillEdit,
  skillImport,
  skillPromote,
  skillRefuse,
  skillRepoUnfollow,
  skillRevert,
  skillShare,
} from "../verbs/catalog";
import { family, flag, text } from "../verbs/declare";
import { skillVerdictCall } from "./learnedSkillReview";
import type { Reading } from "./listing";
import { ownerLabel, type SkillOwner } from "./skillLibrary";
import {
  type FoundSkill,
  type SkillRepoReport,
  skillRepoCheckVerb,
  skillRepoFollowVerb,
} from "./skillSources";
import { decodeJson, isRow } from "./wire";

function optional(value: string): string | undefined {
  return value.trim() === "" ? undefined : value.trim();
}

export interface SkillDraft {
  name: string;
  owner: SkillOwner;
  note: string;
  body: string;
}

export function createSkill(draft: SkillDraft, language: Language): Promise<Failure | null> {
  return act(
    skillCreate,
    {
      operands: [draft.name.trim()],
      owner: ownerLabel(draft.owner),
      note: optional(draft.note),
      body: draft.body,
    },
    language,
  );
}

export function editSkill(
  name: string,
  shown: number | null,
  body: string,
  note: string,
  language: Language,
): Promise<Failure | null> {
  return act(
    skillEdit,
    { operands: [name], expect: shown ?? undefined, body, note: optional(note) },
    language,
  );
}

export function revertSkill(
  name: string,
  to: number,
  note: string,
  language: Language,
): Promise<Failure | null> {
  return act(skillRevert, { operands: [name], to, note: optional(note) }, language);
}

export function shareSkill(
  name: string,
  owner: SkillOwner,
  language: Language,
): Promise<Failure | null> {
  return act(skillShare, { operands: [name], owner: ownerLabel(owner) }, language);
}

export function promoteSkill(
  key: string,
  owner: SkillOwner,
  language: Language,
): Promise<Failure | null> {
  return act(skillPromote, { operands: [key], owner: ownerLabel(owner) }, language);
}

export function importSkill(
  found: FoundSkill,
  owner: SkillOwner,
  language: Language,
): Promise<Failure | null> {
  return act(
    skillImport,
    { operands: [found.name], from: optional(found.root), owner: ownerLabel(owner) },
    language,
  );
}

export function acceptProposal(
  name: string,
  id: string,
  shown: number | null,
  language: Language,
): Promise<Failure | null> {
  return act(skillAccept, { operands: [name, id], expect: shown ?? undefined }, language);
}

export function refuseProposal(
  name: string,
  id: string,
  reason: string,
  language: Language,
): Promise<Failure | null> {
  return act(skillRefuse, { operands: [name, id], reason: optional(reason) }, language);
}

export interface UseChange {
  agent: string | null;
  active: boolean;
  condition: string;
}

function endsInheritance(json: string): boolean | null {
  const decoded = decodeJson(json);
  return isRow(decoded) ? decoded.no_longer_inherits === true : null;
}

const skillActivateVerb = family("skill").read("activate", endsInheritance, {
  json: true,
  params: { name: text(), agent: text(), default: flag(), when: text(), off: flag() },
});

export function changeUse(
  name: string,
  { active, agent, condition }: UseChange,
  language: Language,
): Promise<Reading<boolean>> {
  return read(
    skillActivateVerb,
    {
      name,
      agent: agent ?? undefined,
      default: agent === null || undefined,
      when: active ? optional(condition) : undefined,
      off: !active || undefined,
    },
    language,
  );
}

export function judgeLearned(
  key: string,
  verdict: "approve" | "refuse",
  language: Language,
): Promise<Failure | null> {
  return pluginAct(skillVerdictCall(key, verdict), language);
}

export interface RepoDraft {
  origin: string;
  ref: string;
  path: string;
  owner: SkillOwner;
}

export function followRepo(
  draft: RepoDraft,
  confirmed: boolean,
  language: Language,
): Promise<Reading<SkillRepoReport[]>> {
  return read(
    skillRepoFollowVerb,
    {
      operands: [draft.origin.trim()],
      ref: optional(draft.ref),
      path: optional(draft.path),
      owner: ownerLabel(draft.owner),
      yes: confirmed || undefined,
    },
    language,
  );
}

export function checkRepo(
  id: string,
  confirmed: boolean,
  language: Language,
): Promise<Reading<SkillRepoReport[]>> {
  return read(skillRepoCheckVerb, { operands: [id], yes: confirmed || undefined }, language);
}

export function unfollowRepo(id: string, language: Language): Promise<Failure | null> {
  return act(skillRepoUnfollow, { operands: [id] }, language);
}
