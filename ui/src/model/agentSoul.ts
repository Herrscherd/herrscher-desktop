import type { SourceLine, SourceSpan } from "../lib/ui";

export interface SoulChange {
  lines: readonly number[];
  count: number;
}

const headingLine = /^(#{1,6})\s/;
const listLine = /^(\s*[-*])(\s.*)$/;
const alertWord = /\b(bloquante?s?|blocking)\b/i;

function commonSuffixTable(before: readonly string[], after: readonly string[]): number[][] {
  const table = Array.from({ length: before.length + 1 }, () =>
    new Array<number>(after.length + 1).fill(0),
  );
  for (let left = before.length - 1; left >= 0; left -= 1) {
    for (let right = after.length - 1; right >= 0; right -= 1) {
      const row = table[left] as number[];
      const below = table[left + 1] as number[];
      row[right] =
        before[left] === after[right]
          ? (below[right + 1] ?? 0) + 1
          : Math.max(below[right] ?? 0, row[right + 1] ?? 0);
    }
  }
  return table;
}

function commonHead(before: readonly string[], after: readonly string[]): number {
  let head = 0;
  while (head < before.length && head < after.length && before[head] === after[head]) {
    head += 1;
  }
  return head;
}

export function soulChange(saved: string, draft: string): SoulChange {
  const head = commonHead(saved.split("\n"), draft.split("\n"));
  const savedRest = saved.split("\n").slice(head);
  const draftRest = draft.split("\n").slice(head);
  const tail = commonHead([...savedRest].reverse(), [...draftRest].reverse());
  const before = savedRest.slice(0, savedRest.length - tail);
  const after = draftRest.slice(0, draftRest.length - tail);
  const table = commonSuffixTable(before, after);
  const lines: number[] = [];
  let count = 0;
  let removed = 0;
  let added = 0;
  let left = 0;
  let right = 0;
  const closeHunk = (): void => {
    count += Math.max(removed, added);
    removed = 0;
    added = 0;
  };
  while (left < before.length || right < after.length) {
    if (left < before.length && right < after.length && before[left] === after[right]) {
      closeHunk();
      left += 1;
      right += 1;
    } else if (
      left < before.length &&
      (right >= after.length || (table[left + 1]?.[right] ?? 0) >= (table[left]?.[right + 1] ?? 0))
    ) {
      removed += 1;
      left += 1;
    } else {
      added += 1;
      lines.push(head + right + 1);
      right += 1;
    }
  }
  closeHunk();
  return { lines, count };
}

function proseSpans(text: string): SourceSpan[] {
  const alert = alertWord.exec(text);
  if (alert === null) {
    return text === "" ? [] : [{ kind: "plain", text }];
  }
  const [word] = alert;
  const end = alert.index + word.length;
  return [
    ...(alert.index === 0 ? [] : [{ kind: "plain" as const, text: text.slice(0, alert.index) }]),
    { kind: "alert", text: word },
    ...proseSpans(text.slice(end)),
  ];
}

function lineSpans(line: string): SourceSpan[] {
  const heading = headingLine.exec(line);
  if (heading !== null) {
    return [{ kind: heading[1] === "#" ? "title" : "heading", text: line }];
  }
  const item = listLine.exec(line);
  if (item !== null) {
    return [{ kind: "mark", text: item[1] ?? "" }, ...proseSpans(item[2] ?? "")];
  }
  return proseSpans(line);
}

export function soulLines(soul: string): SourceLine[] {
  return soul.split("\n").map(lineSpans);
}
