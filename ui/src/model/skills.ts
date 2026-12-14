import { type DaemonVerb, verbKey } from "./commands";
import { decodeJson, isRow, text } from "./wire";

export interface SkillOption {
  name: string;
  origin: string;
  description: string;
  lastSeen: string;
  approved: boolean;
}

const learnedOrigin = "learned";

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
      lastSeen: text(row, "lastSeen"),
      approved: row.approved === true,
    });
  }
  return skills;
}

export function learnedSkills(skills: readonly SkillOption[]): SkillOption[] {
  return skills.filter((skill) => skill.origin === learnedOrigin);
}

export function learnedSkillsAwaitingApproval(skills: readonly SkillOption[]): SkillOption[] {
  return learnedSkills(skills).filter((skill) => !skill.approved);
}

export function skillApproveArgv(name: string): string[] {
  return ["skill", "approve", `--key=${name}`];
}

const skillApproveVerb = "skill approve";

export function skillApprovalAvailable(verbs: readonly DaemonVerb[]): boolean {
  return verbs.some((verb) => verbKey(verb) === skillApproveVerb);
}
