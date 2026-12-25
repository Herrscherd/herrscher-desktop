import { isCheck, type MarkdownBlock, plainRuns, type TableBlock } from "./markdown";

const verdictTones = ["ok", "warn", "err", "info"] as const;

export type VerdictTone = (typeof verdictTones)[number];

export type ReplyCell =
  | { kind: "text"; text: string }
  | { kind: "flag"; on: boolean }
  | { kind: "verdict"; text: string; tone: VerdictTone };

export interface ReplyTable {
  kind: "table";
  artifact: string | null;
  title: string;
  columns: string[];
  rows: ReplyCell[][];
}

export interface PlacedTable {
  offset: number;
  table: ReplyTable;
}

export type ReplyBlock = Exclude<MarkdownBlock, TableBlock> | ReplyTable;

export const tableArtifact = "hx.table";
const longestLeadingCell = 28;
const longestSharedCell = 12;
const mostSharedColumns = 5;
const mostRowsInline = 6;
const previewedRows = 3;

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cellOf(value: unknown): ReplyCell | null {
  if (typeof value === "string") {
    return { kind: "text", text: value };
  }
  if (typeof value === "boolean") {
    return { kind: "flag", on: value };
  }
  if (!isFields(value) || typeof value.text !== "string") {
    return null;
  }
  const tone = verdictTones.find((known) => known === value.tone);
  return tone === undefined
    ? { kind: "text", text: value.text }
    : { kind: "verdict", text: value.text, tone };
}

function rowOf(value: unknown): ReplyCell[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const cells = value.map(cellOf).filter((cell): cell is ReplyCell => cell !== null);
  return cells.length === value.length ? cells : null;
}

export function replyTableOf(value: unknown): ReplyTable | null {
  if (!isFields(value) || value.type !== tableArtifact) {
    return null;
  }
  const { title, columns, rows } = value;
  if (!Array.isArray(columns) || !Array.isArray(rows)) {
    return null;
  }
  const labels = columns.filter((column): column is string => typeof column === "string");
  const cells = rows.map(rowOf).filter((row): row is ReplyCell[] => row !== null);
  if (labels.length === 0 || labels.length !== columns.length || cells.length !== rows.length) {
    return null;
  }
  return {
    kind: "table",
    artifact: tableArtifact,
    title: typeof title === "string" ? title : "",
    columns: labels,
    rows: cells,
  };
}

function markdownTable({ title, header, rows }: TableBlock): ReplyTable {
  return {
    kind: "table",
    artifact: null,
    title,
    columns: header,
    rows: rows.map((cells) =>
      cells.map((text) => (isCheck(text) ? { kind: "flag", on: true } : { kind: "text", text })),
    ),
  };
}

export function replyBlocks(
  text: string,
  tables: readonly PlacedTable[],
  parse: (source: string) => MarkdownBlock[],
): ReplyBlock[] {
  const written = (source: string): ReplyBlock[] =>
    parse(source).map((block) => (block.kind === "table" ? markdownTable(block) : block));
  if (tables.length === 0) {
    return written(text);
  }
  const blocks: ReplyBlock[] = [];
  let cursor = 0;
  const writeUpTo = (end: number) => {
    const source = text.slice(cursor, end);
    if (source.trim() !== "") {
      blocks.push(...written(source));
    }
    cursor = Math.max(cursor, end);
  };
  for (const { offset, table } of tables) {
    writeUpTo(offset);
    blocks.push(table);
  }
  writeUpTo(text.length);
  return blocks;
}

function cellLength(cell: ReplyCell): number {
  return cell.kind === "flag" ? 0 : plainRuns(cell.text).length;
}

export function fitsEvenColumns({ columns, rows }: Pick<ReplyTable, "columns" | "rows">): boolean {
  const fits = (length: number, index: number) =>
    length <= (index === 0 ? longestLeadingCell : longestSharedCell);
  return (
    columns.length > 1 &&
    columns.length <= mostSharedColumns &&
    columns.every((label, index) => fits(plainRuns(label).length, index)) &&
    rows.every((cells) => cells.every((cell, index) => fits(cellLength(cell), index)))
  );
}

export function previewRows({
  artifact,
  rows,
}: Pick<ReplyTable, "artifact" | "rows">): ReplyCell[][] {
  return artifact === null || rows.length <= mostRowsInline ? rows : rows.slice(0, previewedRows);
}
