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
