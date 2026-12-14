import type { MessageKey } from "../i18n";
import { decodeJson, isRow, text } from "./wire";

export const skillOrigins = ["learned", "installed"] as const;
export type SkillOrigin = (typeof skillOrigins)[number];

export type SkillFilter = "all" | SkillOrigin;

export interface SkillOption {
  name: string;
  origin: string;
  description: string;
  state: string;
  approved: boolean;
  lastSeen: string;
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
    skills.push({
      name,
      origin: text(row, "origin"),
      description: text(row, "description"),
      state: text(row, "state"),
      approved: row.approved === true,
      lastSeen: text(row, "lastSeen"),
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

const skillTints = ["#fdba74", "#93c5fd", "#6ee7b7", "#c4b5fd", "#d4d4d4", "#f0abfc"] as const;

export function skillTint(name: string): string {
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
