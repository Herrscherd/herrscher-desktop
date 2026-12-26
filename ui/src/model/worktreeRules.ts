import { callOf, type VerbCall } from "../verbs/call";
import { worktreeSetRules } from "../verbs/catalog";
import { family, text as textParam } from "../verbs/declare";
import { decodeJson, isRow, text, textList } from "./wire";

export const baseRules = ["origin", "head"] as const;
export const afterMergeRules = ["delete", "keep"] as const;

export interface WorktreeRules {
  project: string;
  base: string;
  template: string;
  afterMerge: string;
  push: string;
  forbidden: string[];
}

export type RuleName = Exclude<keyof WorktreeRules, "project">;

export function parseWorktreeRules(json: string): WorktreeRules | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.rules)) {
    return null;
  }
  const values: Record<string, unknown> = {};
  for (const entry of decoded.rules) {
    if (!isRow(entry)) {
      return null;
    }
    values[text(entry, "rule")] = entry.value;
  }
  const rules = {
    project: text(decoded, "project"),
    base: text(values, "base"),
    template: text(values, "template"),
    afterMerge: text(values, "after-merge"),
    push: text(values, "push"),
    forbidden: textList(values, "forbidden"),
  };
  const complete = [rules.base, rules.template, rules.afterMerge, rules.push].every(
    (value) => value !== "",
  );
  return complete && Array.isArray(values.forbidden) ? rules : null;
}

export const worktreeRulesVerb = family("worktree").read("rules", parseWorktreeRules, {
  json: true,
  params: { project: textParam(true) },
});

export function worktreeRulesCall(
  project: string,
  change: Partial<Omit<WorktreeRules, "project">>,
): VerbCall {
  const { afterMerge, ...others } = change;
  return callOf(worktreeSetRules, { project, ...others, "after-merge": afterMerge });
}

export function forbiddenWith(patterns: readonly string[], typed: string): string[] | null {
  const added = typed.split(",").map((pattern) => pattern.trim());
  const fresh = [...new Set(added)].filter(
    (pattern) => pattern !== "" && !patterns.includes(pattern),
  );
  return fresh.length === 0 ? null : [...patterns, ...fresh];
}
