import type { MessageKey } from "../i18n";
import type { ColorToken } from "../lib/ui/token";
import { decodeJson, isRow, text } from "./wire";

const learnedOrigin = "learned";

export const skillOrigins = [learnedOrigin, "installed"] as const;
export type SkillOrigin = (typeof skillOrigins)[number];

export type SkillFilter = "all" | SkillOrigin;

export interface SkillOption {
  name: string;
  origin: string;
  description: string;
  state: string;
  approved: boolean | null;
  lastSeen: string | null;
  path: string;
}

export function parseSkillList(json: string): SkillOption[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const skills: SkillOption[] = [];
  for (const row of decoded) {
    if (!isRow(row)) {
      return null;
    }
    const name = text(row, "name");
    if (name === "") {
      return null;
    }
    const origin = text(row, "origin");
    const lastSeen = text(row, "lastSeen");
    skills.push({
      name,
      origin,
      description: text(row, "description"),
      state: text(row, "state"),
      approved: origin === learnedOrigin ? row.approved === true : null,
      lastSeen: lastSeen === "" ? null : lastSeen,
      path: text(row, "path"),
    });
  }
  return skills;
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

const skillTints = [
  "var(--hue-amber)",
  "var(--info)",
  "var(--ok)",
  "var(--agent)",
  "var(--skill-neutral)",
  "var(--hue-fuchsia)",
] as const;

export function skillTint(name: string): ColorToken {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 2147483647;
  }
  return skillTints[hash % skillTints.length] ?? skillTints[0];
}

export function skillInitials(name: string): string {
  const words = name.split(/[-_\s.]+/).filter((word) => word !== "");
  const initials =
    words.length >= 2
      ? words
          .slice(0, 2)
          .map((word) => word.charAt(0))
          .join("")
      : words.join("").slice(0, 2);
  return initials.toLocaleUpperCase();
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

export function learnedSkills(skills: readonly SkillOption[]): SkillOption[] {
  return skills.filter((skill) => skill.origin === learnedOrigin);
}

export function learnedSkillsAwaitingApproval(skills: readonly SkillOption[]): SkillOption[] {
  return learnedSkills(skills).filter((skill) => !skill.approved);
}
