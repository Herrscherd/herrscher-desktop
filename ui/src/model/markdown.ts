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
  title: string;
  header: string[];
  rows: string[][];
}

export type MarkdownBlock = TextBlock | TableBlock;

const inlinePattern = /\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
const titlePattern = /^(?:#{1,6}\s+(.+?)\s*#*|\*\*([^*]+)\*\*)$/;
const verdictPattern = /^([🟢🟡🔴])\s*(\S.*)$/u;
const checkPattern = /^[✓✔✅]\uFE0F?$/u;
const longestWholeTable = 8;
const previewedRows = 3;
const longestLeadingCell = 28;
const longestSharedCell = 12;
const mostSharedColumns = 5;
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
  return header.includes("|") && separatorPattern.test(separator.trim());
}

function withoutBlankEdges(lines: readonly string[]): string[] {
  const filled = (line: string) => line.trim() !== "";
  return lines.slice(lines.findIndex(filled), lines.findLastIndex(filled) + 1);
}

function takeTitle(lines: string[]): string {
  const last = lines.findLastIndex((line) => line.trim() !== "");
  const [, heading, bold] = titlePattern.exec((lines[last] ?? "").trim()) ?? [];
  const title = heading ?? bold ?? "";
  if (title !== "") {
    lines.splice(last);
  }
  return plainRuns(title);
}

function plainRuns(source: string): string {
  return inlineRuns(source)
    .map((run) => run.text)
    .join("");
}

export function markdownBlocks(source: string): MarkdownBlock[] {
  if (source.trim() === "") {
    return [{ kind: "text", text: source }];
  }
  const lines = source.split("\n");
  const blocks: MarkdownBlock[] = [];
  let pending: string[] = [];
  const flush = () => {
    const text = withoutBlankEdges(pending).join("\n");
    if (text !== "") {
      blocks.push({ kind: "text", text });
    }
    pending = [];
  };
  let index = 0;
  while (index < lines.length) {
    if (isTableStart(lines, index)) {
      const title = takeTitle(pending);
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
      blocks.push({ kind: "table", title, header, rows });
    } else {
      pending.push(lines[index] ?? "");
      index += 1;
    }
  }
  flush();
  return blocks;
}

export interface Verdict {
  tone: "ok" | "warn" | "err";
  text: string;
}

const verdictTones: ReadonlyMap<string, Verdict["tone"]> = new Map([
  ["🟢", "ok"],
  ["🟡", "warn"],
  ["🔴", "err"],
]);

export function verdictOf(cell: string): Verdict | null {
  const [, mark = "", text = ""] = verdictPattern.exec(cell) ?? [];
  const tone = verdictTones.get(mark);
  return tone === undefined ? null : { tone, text };
}

export function previewRowsOf(rows: string[][]): string[][] {
  return rows.length > longestWholeTable ? rows.slice(0, previewedRows) : rows;
}

export function answersYesOrNo(table: TableBlock, column: number): boolean {
  return table.rows.some((cells) => isCheck(cells[column] ?? ""));
}

export function isCheck(cell: string): boolean {
  return checkPattern.test(cell);
}

export function fitsEvenColumns(table: TableBlock): boolean {
  return (
    table.header.length > 1 &&
    table.header.length <= mostSharedColumns &&
    [table.header, ...table.rows].every((cells) =>
      cells.every(
        (cell, index) =>
          plainRuns(cell).length <= (index === 0 ? longestLeadingCell : longestSharedCell),
      ),
    )
  );
}
