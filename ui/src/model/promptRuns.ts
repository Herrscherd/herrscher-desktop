import type { ForgeIssue } from "./forge";
import { textParts } from "./mentions";

export interface PromptRun {
  kind: "text" | "issue" | "path";
  text: string;
}

const issueReference = /(?<!\S)#\d+/g;

export function promptRuns(prompt: string, issues: readonly ForgeIssue[]): PromptRun[] {
  const known = new Set(issues.map(({ number }) => `#${number}`));
  return textParts(prompt).flatMap(({ text, mention }): PromptRun[] =>
    mention ? [{ kind: "path", text }] : issueRuns(text, known),
  );
}

function issueRuns(text: string, known: ReadonlySet<string>): PromptRun[] {
  const runs: PromptRun[] = [];
  let last = 0;
  for (const match of text.matchAll(issueReference)) {
    if (!known.has(match[0])) {
      continue;
    }
    if (match.index > last) {
      runs.push({ kind: "text", text: text.slice(last, match.index) });
    }
    runs.push({ kind: "issue", text: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    runs.push({ kind: "text", text: text.slice(last) });
  }
  return runs;
}
