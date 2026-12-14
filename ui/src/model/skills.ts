import { decodeJson, isRow, text } from "./wire";

export interface SkillOption {
  name: string;
  origin: string;
  description: string;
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
    skills.push({ name, origin: text(row, "origin"), description: text(row, "description") });
  }
  return skills;
}
