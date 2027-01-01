import type { Language, Translate } from "../i18n";
import { type PluginCall, pluginCall, pluginRead } from "../verbs/call";
import type { Reading } from "./listing";
import { memoryPaths } from "./memoryPaths";
import type { SkillOption } from "./skills";
import { decodeJson, isRow } from "./wire";

export type SkillVerdict = "approve" | "refuse";

const verdictPaths = {
  approve: memoryPaths.skillApproval,
  refuse: memoryPaths.skillRefusal,
} as const;

export function skillVerdictCall(name: string, verdict: SkillVerdict): PluginCall {
  return pluginCall(verdictPaths[verdict], { key: name }, false);
}

export function parseSkillText(json: string): string | null {
  const decoded = decodeJson(json);
  return isRow(decoded) && typeof decoded.body === "string" ? decoded.body : null;
}

export function readSkillText(name: string, language: Language): Promise<Reading<string>> {
  return pluginRead(
    pluginCall(memoryPaths.skillText, { key: name }, true),
    language,
    parseSkillText,
  );
}

export function proposalText(skill: SkillOption, t: Translate): string {
  if (skill.sessions === null) {
    return skill.description;
  }
  const seen = t(skill.sessions === 1 ? "memory.skills.seen.one" : "memory.skills.seen.many", {
    count: skill.sessions,
  });
  return skill.description === ""
    ? seen
    : t("memory.skills.described", { description: skill.description, seen });
}
