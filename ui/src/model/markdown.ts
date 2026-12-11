export type InlineRun =
  | { kind: "text"; text: string }
  | { kind: "strong"; text: string }
  | { kind: "code"; text: string };

export interface TextBlock {
  kind: "text";
  text: string;
}

export interface TableBlock {
  kind: "table";
  header: string[];
  rows: string[][];
}

export type MarkdownBlock = TextBlock | TableBlock;

const inlinePattern = /\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
const separatorPattern = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/;

export function inlineRuns(source: string): InlineRun[] {
  const runs: InlineRun[] = [];
  let cursor = 0;
  for (const match of source.matchAll(inlinePattern)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      runs.push({ kind: "text", text: source.slice(cursor, index) });
    }
    const [whole, strong, code] = match;
    runs.push(
      strong === undefined ? { kind: "code", text: code ?? "" } : { kind: "strong", text: strong },
    );
    cursor = index + whole.length;
  }
  if (cursor < source.length) {
    runs.push({ kind: "text", text: source.slice(cursor) });
  }
  return runs;
}

function cellsOf(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableStart(lines: readonly string[], index: number): boolean {
  const header = lines[index] ?? "";
  const separator = lines[index + 1] ?? "";
  return header.includes("|") && separatorPattern.test(separator.trim()) && separator.includes("-");
}

export function markdownBlocks(source: string): MarkdownBlock[] {
  const lines = source.split("\n");
  const blocks: MarkdownBlock[] = [];
  let pending: string[] = [];
  const flush = () => {
    if (pending.length > 0) {
      blocks.push({ kind: "text", text: pending.join("\n") });
      pending = [];
    }
  };
  let index = 0;
  while (index < lines.length) {
    if (isTableStart(lines, index)) {
      flush();
      const header = cellsOf(lines[index] ?? "");
      const rows: string[][] = [];
      index += 2;
      while (
        index < lines.length &&
        (lines[index] ?? "").includes("|") &&
        (lines[index] ?? "").trim() !== ""
      ) {
        rows.push(cellsOf(lines[index] ?? ""));
        index += 1;
      }
      blocks.push({ kind: "table", header, rows });
    } else {
      pending.push(lines[index] ?? "");
      index += 1;
    }
  }
  flush();
  return blocks;
}
