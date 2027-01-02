import type { MessageKey, Translate } from "../i18n";
import type { ColorToken } from "../lib/ui/token";
import { family } from "../verbs/declare";
import { decodeJson, isRow, optionalCount, type Row, text, textList } from "./wire";

export const learnedOrigin = "learned";

export const skillOrigins = [learnedOrigin, "installed"] as const;
const namedOrigins = [...skillOrigins, "library"] as const;
export type SkillOrigin = (typeof skillOrigins)[number];

export type SkillFilter = "all" | SkillOrigin;

export interface SkillOption {
  name: string;
  label: string;
  owner: string;
  origin: string;
  description: string;
  state: string;
  approved: boolean | null;
  lastSeen: string | null;
  path: string;
  scope: string;
  offered: boolean;
  sessions: number | null;
}

export function skillOriginText(origin: string, translate: Translate): string {
  const known = namedOrigins.find((candidate) => candidate === origin);
  return known === undefined ? origin : translate(`skills.origin.${known}`);
}

function agentOfLearnedKey(key: string): string {
  const parts = key.split("/");
  return parts.length === 4 && parts[0] === "agents" && parts[2] === "skills"
    ? (parts[1] ?? "")
    : "";
}

export function skillOptionOf(row: Row): SkillOption | null {
  const name = text(row, "name");
  if (name === "") {
    return null;
  }
  const origin = text(row, "origin");
  return {
    name,
    label: text(row, "label") || name,
    owner: textList(row, "agents")[0] ?? agentOfLearnedKey(name),
    origin,
    description: text(row, "description"),
    state: text(row, "state"),
    approved: origin === learnedOrigin ? row.approved === true : null,
    lastSeen: text(row, "lastSeen") || null,
    path: text(row, "path"),
    scope: text(row, "scope"),
    offered: row.offered !== false,
    sessions: optionalCount(row, "sessions"),
  };
}

export function parseSkillList(json: string): SkillOption[] | null {
  const decoded = decodeJson(json);
  return Array.isArray(decoded) && decoded.every(isRow)
    ? decoded.map(skillOptionOf).filter((skill) => skill !== null)
    : null;
}

const skillStateKeys = new Map<string, MessageKey>([
  ["", "skills.state.active"],
  ["active", "skills.state.active"],
  ["stale", "skills.state.stale"],
  ["archived", "skills.state.archived"],
]);

export function skillStateKey(state: string): MessageKey {
  return skillStateKeys.get(state) ?? "skills.state.unknown";
}

export const skillTints = [
  "var(--hue-amber-soft)",
  "var(--info-soft)",
  "var(--ok-soft)",
  "var(--agent-soft)",
  "var(--title)",
  "var(--hue-fuchsia-soft)",
] as const;

export function skillTint(name: string): ColorToken {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 2147483647;
  }
  return skillTints[hash % skillTints.length] ?? skillTints[0];
}

export function filterSkills(
  skills: SkillOption[],
  filter: SkillFilter,
  query: string,
): SkillOption[] {
  const needle = query.trim().toLocaleLowerCase();
  return skills.filter(
    (skill) =>
      (filter === "all" || skill.origin === filter) &&
      (needle === "" || `${skill.name} ${skill.description}`.toLocaleLowerCase().includes(needle)),
  );
}

export function offeredSkills(skills: readonly SkillOption[]): SkillOption[] {
  return skills.filter((skill) => skill.offered);
}

export function skillQualifiers(skills: readonly SkillOption[]): ReadonlyMap<string, string> {
  const labelCounts = new Map<string, number>();
  for (const skill of skills) {
    labelCounts.set(skill.label, (labelCounts.get(skill.label) ?? 0) + 1);
  }
  const qualifiers = new Map<string, string>();
  for (const skill of skills) {
    const qualifier = skill.owner === "" ? skill.name : skill.owner;
    const repeatsTheLabel = skill.owner === "" && qualifier === skill.label;
    if ((labelCounts.get(skill.label) ?? 0) > 1 && !repeatsTheLabel) {
      qualifiers.set(skill.name, qualifier);
    }
  }
  return qualifiers;
}

export function learnedSkills(skills: readonly SkillOption[]): SkillOption[] {
  return skills.filter((skill) => skill.origin === learnedOrigin);
}

const activeStates = new Set(["", "active"]);

export function learnedSkillsAwaitingApproval(skills: readonly SkillOption[]): SkillOption[] {
  return learnedSkills(skills).filter((skill) => activeStates.has(skill.state) && !skill.approved);
}

export const skillListVerb = family("skill").read("list", parseSkillList, { json: true });
