import { describe, expect, it } from "vitest";
import { markdownBlocks } from "./markdown";
import {
  fitsEvenColumns,
  previewRows,
  type ReplyCell,
  type ReplyTable,
  replyBlocks,
  replyTableOf,
} from "./replyTable";

const announced = {
  type: "hx.table",
  title: "Messages lus par les clients",
  columns: ["Message", "TUI", "Verdict"],
  rows: [["`session.delta`", true, { text: "garder", tone: "ok" }]],
};

const text = (value: string): ReplyCell => ({ kind: "text", text: value });

function tableOf(value: unknown): ReplyTable {
  const table = replyTableOf(value);
  if (table === null) {
    throw new Error("the block must be a table");
  }
  return table;
}

describe("replyTableOf", () => {
  it("reads text, flags and verdicts", () => {
    expect(tableOf(announced)).toEqual({
      kind: "table",
      artifact: "hx.table",
      title: "Messages lus par les clients",
      columns: ["Message", "TUI", "Verdict"],
      rows: [
        [
          text("`session.delta`"),
          { kind: "flag", on: true },
          { kind: "verdict", text: "garder", tone: "ok" },
        ],
      ],
    });
  });

  it("keeps the words of a verdict whose tone is unknown", () => {
    const { rows } = tableOf({ ...announced, rows: [[{ text: "à voir", tone: "rose" }]] });
    expect(rows).toEqual([[text("à voir")]]);
  });

  it.each([
    ["another block", { ...announced, type: "hx.stat" }],
    ["no column", { ...announced, columns: [] }],
    ["an unnamed column", { ...announced, columns: ["Message", 4] }],
    ["rows that are not a list", { ...announced, rows: "aucune" }],
    ["a cell of another shape", { ...announced, rows: [["a", 4]] }],
    ["nothing", undefined],
  ])("refuses %s", (_, value) => {
    expect(replyTableOf(value)).toBeNull();
  });
});

describe("replyBlocks", () => {
  const table = tableOf(announced);

  it("places each table where the text had got to", () => {
    const blocks = replyBlocks("Avant. Après.", [{ offset: 6, table }], markdownBlocks);
    expect(blocks.map((block) => block.kind)).toEqual(["paragraph", "table", "paragraph"]);
  });

  it("adds no empty paragraph around a table that ends the reply", () => {
    const blocks = replyBlocks("Avant.", [{ offset: 6, table }], markdownBlocks);
    expect(blocks.map((block) => block.kind)).toEqual(["paragraph", "table"]);
  });

  it("turns a written table into the same shape, its check marks into flags", () => {
    const written = "| Message | TUI |\n| --- | --- |\n| a | ✓ |";
    expect(replyBlocks(written, [], markdownBlocks)).toEqual([
      {
        kind: "table",
        artifact: null,
        title: "",
        columns: ["Message", "TUI"],
        rows: [[text("a"), { kind: "flag", on: true }]],
      },
    ]);
  });
});

describe("fitsEvenColumns", () => {
  const shape = (columns: string[], ...rows: string[][]) => ({
    columns,
    rows: rows.map((cells) => cells.map(text)),
  });

  it("shares the width when only the first column may be long", () => {
    expect(
      fitsEvenColumns(shape(["Message", "App"], ["`legacy.status_version_one1`", "retirer"])),
    ).toBe(true);
  });

  it("measures the text without its marks", () => {
    expect(fitsEvenColumns(shape(["Message", "App"], ["a", "**douze lettres**"]))).toBe(false);
    expect(fitsEvenColumns(shape(["Message", "App"], ["a", "**douze lettre**"]))).toBe(true);
  });

  it.each([
    ["a single column", shape(["Message"], ["a"])],
    ["a long header", shape(["Message", "Verdict détaillé"], ["a", "b"])],
    ["a long first cell", shape(["Message", "App"], ["a".repeat(29), "b"])],
    ["too many columns", shape(["a", "b", "c", "d", "e", "f"])],
  ])("lets the content decide for %s", (_, wide) => {
    expect(fitsEvenColumns(wide)).toBe(false);
  });
});

describe("previewRows", () => {
  const rowsOf = (count: number) =>
    Array.from({ length: count }, (_, index) => [text(String(index))]);

  it("shows only the head of a long artifact, which opens in full on demand", () => {
    expect(previewRows({ artifact: "hx.table", rows: rowsOf(6) })).toHaveLength(6);
    expect(previewRows({ artifact: "hx.table", rows: rowsOf(7) })).toEqual(rowsOf(3));
  });

  it("never cuts a table written in the reply", () => {
    expect(previewRows({ artifact: null, rows: rowsOf(7) })).toHaveLength(7);
  });
});
