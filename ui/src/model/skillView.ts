import { joinedClauses, type Language, type Translate } from "../i18n";
import type { SelectGroup } from "../lib/ui";
import type { ColorToken } from "../lib/ui/token";
import type { AgentOption } from "./agents";
import { wordInitials } from "./agents";
import { homePath } from "./format";
import type { Reading } from "./listing";
import { type CountedKey, compactCount, countedText } from "./mcpServers";
import type { SkillBoard } from "./skillBoard";
import {
  isInLibrary,
  isReadOnly,
  type LibrarySkill,
  ownerLabel,
  type SignHue,
  type SkillOwner,
} from "./skillLibrary";
import type { SkillProposal } from "./skillProposals";
import { type FoundSkill, isMissingFromLibrary, shownOrigin } from "./skillSources";
import { learnedOrigin, skillTint } from "./skills";
import type { SkillOpenings } from "./skillUsage";

export const skillFilters = ["all", "org", "project", "me", "learned"] as const;
export type LibraryFilter = (typeof skillFilters)[number];

export function isLearned(skill: LibrarySkill): boolean {
  return skill.origin === learnedOrigin;
}

function passes(skill: LibrarySkill, filter: LibraryFilter): boolean {
  if (filter === "all") {
    return true;
  }
  return filter === "learned" ? isLearned(skill) : skill.ownedBy?.kind === filter;
}

export function listedSkills(
  skills: readonly LibrarySkill[],
  filter: LibraryFilter,
  query: string,
): LibrarySkill[] {
  const needle = query.trim().toLocaleLowerCase();
  return skills.filter(
    (skill) =>
      passes(skill, filter) &&
      `${skill.label} ${skill.name} ${skill.description}`.toLocaleLowerCase().includes(needle),
  );
}

export function valueOr<T>(reading: Reading<T>, fallback: T): T {
  return reading.ok ? reading.value : fallback;
}

export function proposalFor(board: SkillBoard, name: string): SkillProposal | null {
  return board.proposals.ok
    ? (board.proposals.value.pending.find((proposal) => proposal.skill === name) ?? null)
    : null;
}

const divergedState = "diverged";

export function hasDiverged(skill: LibrarySkill): boolean {
  return skill.edited || skill.copies.some((copy) => copy.state === divergedState);
}

function divergedHost(skill: LibrarySkill): string {
  return skill.copies.find((copy) => copy.state === divergedState)?.host ?? "";
}

export function hasFacts(skill: LibrarySkill): boolean {
  return (
    !isInLibrary(skill) || skill.path !== "" || skill.lastSeen !== null || skill.copies.length > 0
  );
}

const restingStates = ["stale", "archived"];

export type SkillMark =
  | { kind: "unreadable" }
  | { kind: "proposed"; version: number | null }
  | { kind: "diverged" }
  | { kind: "resting"; state: string }
  | { kind: "learned"; agent: string }
  | { kind: "plugin" }
  | { kind: "withheld" }
  | { kind: "installed" }
  | { kind: "private" }
  | { kind: "current" };

export function skillMark(skill: LibrarySkill, proposal: SkillProposal | null): SkillMark {
  if (skill.unreadable) {
    return { kind: "unreadable" };
  }
  if (proposal !== null) {
    return { kind: "proposed", version: skill.version === null ? null : skill.version + 1 };
  }
  if (hasDiverged(skill)) {
    return { kind: "diverged" };
  }
  if (restingStates.includes(skill.state)) {
    return { kind: "resting", state: skill.state };
  }
  if (isLearned(skill)) {
    return { kind: "learned", agent: skill.owner };
  }
  if (isReadOnly(skill)) {
    return { kind: "plugin" };
  }
  if (!isInLibrary(skill)) {
    return { kind: skill.offered ? "installed" : "withheld" };
  }
  return { kind: isMine(skill) ? "private" : "current" };
}

export function ownerText({ kind, name }: SkillOwner, t: Translate): string {
  return kind === "me" ? t("skills.owner.me") : t(`skills.owner.${kind}`, { name });
}

export function versionText(version: number, t: Translate): string {
  return t("skills.version", { version });
}

function isMine(skill: LibrarySkill): boolean {
  return skill.ownedBy?.kind === "me";
}

function learnedPlace(skill: LibrarySkill, t: Translate): string[] {
  return [
    skill.provenance?.kind === "memory"
      ? t("skills.place.memory", { name: skill.provenance.name })
      : "",
    t(skill.approved ? "skills.place.promotable" : "skills.place.unapproved"),
  ];
}

function ownedPlace(skill: LibrarySkill, owner: SkillOwner, t: Translate): string[] {
  const from = skill.provenance;
  const host = divergedHost(skill);
  const known = [
    from?.kind === "repo" ? t("skills.place.repo", { name: shownOrigin(from.name) }) : "",
    host === "" ? "" : t("skills.place.editedOn", { host }),
    isMine(skill) && skill.neverShared ? t("skills.place.neverShared") : "",
  ].filter((part) => part !== "");
  const version = skill.version === null ? "" : versionText(skill.version, t);
  return [ownerText(owner, t), ...(known.length > 0 ? known : [version])];
}

export function skillPlace(skill: LibrarySkill, qualifier: string, t: Translate): string {
  const parts = [qualifier];
  if (isLearned(skill)) {
    parts.push(...learnedPlace(skill, t));
  } else if (isReadOnly(skill)) {
    parts.push(skill.provenance?.name ?? "", t("skills.place.readOnly"));
  } else if (skill.ownedBy === null) {
    parts.push(skill.path || skill.scope);
  } else {
    parts.push(...ownedPlace(skill, skill.ownedBy, t));
  }
  return parts.filter((part) => part !== "").join(" · ");
}

export function loadingAgents(skill: LibrarySkill): string[] {
  const used = skill.uses.map((use) => use.agent).filter((agent) => agent !== "");
  return isLearned(skill) && used.length === 0 && skill.owner !== "" ? [skill.owner] : used;
}

export function agentsText(
  skill: LibrarySkill,
  agents: readonly AgentOption[],
  language: Language,
  t: Translate,
): string {
  const names = loadingAgents(skill);
  const [only] = names;
  if (only === undefined) {
    return t("skills.agents.none");
  }
  if (names.length > 1 && agents.every((agent) => names.includes(agent.name))) {
    return t("skills.agents.all");
  }
  return names.length === 1 ? only : countedText("skills.agents", names.length, language, t);
}

export interface LibraryFigures {
  total: number;
  org: number;
  project: number;
  mine: number;
  others: number;
  learned: number;
  installed: number;
  proposals: number;
  diverged: number;
  unapproved: number;
}

export function libraryFigures(board: SkillBoard): LibraryFigures {
  const { skills } = board.shelf;
  const count = (test: (skill: LibrarySkill) => boolean) => skills.filter(test).length;
  const org = count((skill) => skill.ownedBy?.kind === "org");
  const mine = count(isMine);
  const others = count((skill) => skill.ownedBy?.kind === "person");
  const project = count((skill) => skill.ownedBy?.kind === "project");
  const learned = count(isLearned);
  const installed = count((skill) => !isInLibrary(skill) && !isLearned(skill));
  return {
    total: skills.length,
    org,
    project,
    learned,
    installed,
    mine,
    others,
    proposals: valueOr(board.proposals, { pending: [], unreadable: [] }).pending.length,
    diverged: count(hasDiverged),
    unapproved: count((skill) => isLearned(skill) && skill.approved === false),
  };
}

export function countedClauses(
  counts: readonly (readonly [CountedKey, number])[],
  language: Language,
  t: Translate,
): string {
  return joinedClauses(
    counts.map(([key, count]) => (count === 0 ? "" : countedText(key, count, language, t))),
    t,
  );
}

export interface LoadedBy {
  visible: AgentOption[];
  withheld: AgentOption[];
}

export const loadedByLimit = 3;

export function loadedBy(
  agents: readonly AgentOption[],
  openings: SkillOpenings | null,
  expanded: boolean,
): LoadedBy {
  const opened = (agent: AgentOption) => openings?.byAgent.get(agent.name) ?? 0;
  const ordered = [...agents].sort((left, right) => opened(right) - opened(left));
  return expanded
    ? { visible: ordered, withheld: [] }
    : { visible: ordered.slice(0, loadedByLimit), withheld: ordered.slice(loadedByLimit) };
}

export interface FoundPart {
  kind: "text" | "root" | "skill";
  text: string;
}

const slots = /(\{roots\}|\{names\})/;

export function foundParts(
  found: readonly FoundSkill[],
  language: Language,
  t: Translate,
): FoundPart[] {
  const places = new Map<string, { root: string; project: string }>();
  for (const { root, project } of found) {
    places.set(`${project}\n${root}`, { root, project });
  }
  const placed = [...places.values()].flatMap(({ project, root }, index, all): FoundPart[] => [
    ...(index === 0
      ? []
      : [
          {
            kind: "text" as const,
            text: t(index === all.length - 1 ? "skills.found.and" : "skills.found.comma"),
          },
        ]),
    { kind: "root", text: homePath(root) },
    ...(project === "" ? [] : [{ kind: "text" as const, text: t("skills.found.of", { project }) }]),
  ]);
  const separator = t("text.clauses", { before: "", after: "" });
  const named = found.flatMap((skill, index): FoundPart[] => [
    ...(index === 0 ? [] : [{ kind: "text" as const, text: separator }]),
    { kind: "skill", text: skill.name },
  ]);
  return countedText("skills.found", found.length, language, t)
    .split(slots)
    .flatMap((piece): FoundPart[] => {
      if (piece === "{roots}") {
        return placed;
      }
      return piece === "{names}" ? named : [{ kind: "text", text: piece }];
    });
}

export function importableSkills(board: SkillBoard): FoundSkill[] {
  return valueOr(board.found, []).filter(isMissingFromLibrary);
}

export function shownSkill(
  chosen: string | null,
  listed: readonly LibrarySkill[],
): LibrarySkill | null {
  return listed.find((skill) => skill.name === chosen) ?? listed[0] ?? null;
}

const signTints: Record<SignHue, ColorToken> = {
  amber: "var(--hue-amber-soft)",
  sky: "var(--info-soft)",
  mint: "var(--ok-soft)",
  iris: "var(--agent-soft)",
  neutral: "var(--title)",
  rose: "var(--hue-fuchsia-soft)",
};

export function signTint({ label, sign }: LibrarySkill): ColorToken {
  return sign.hue === null ? skillTint(label) : signTints[sign.hue];
}

export function signInitials({ label, sign }: LibrarySkill): string {
  return sign.initials || wordInitials(label);
}

export type OwnerChoice = "me" | "project" | "org";

export function ownerGroups(
  { projects, organisations }: Pick<SkillBoard, "projects" | "organisations">,
  choices: readonly OwnerChoice[],
  t: Translate,
): SelectGroup[] {
  const owners: SkillOwner[] = [
    { kind: "me", name: "" },
    ...projects.map((name) => ({ kind: "project" as const, name })),
    ...organisations.map((name) => ({ kind: "org" as const, name })),
  ];
  const offered = owners.filter((owner) => choices.some((choice) => choice === owner.kind));
  return [
    {
      label: null,
      options: offered.map((owner) => ({ value: ownerLabel(owner), label: ownerText(owner, t) })),
    },
  ];
}

export function localDay(instant: string): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) {
    return instant;
  }
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const wholeTokensBelow = 1000;

export function skillTokens(language: Language, tokens: number, t: Translate): string {
  return compactCount(language, tokens, t, wholeTokensBelow);
}
