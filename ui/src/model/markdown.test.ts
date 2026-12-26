import { describe, expect, it } from "vitest";
import { inlineRuns, isCheck, markdownBlocks } from "./markdown";

describe("inlineRuns", () => {
  it("returns the whole text as one run when there is no marker", () => {
    expect(inlineRuns("rien ici")).toEqual([{ kind: "text", text: "rien ici" }]);
  });

  it("splits bold and code spans around plain text", () => {
    expect(inlineRuns("Lu **23 messages** dans `core/contracts`.")).toEqual([
      { kind: "text", text: "Lu " },
      { kind: "strong", text: "23 messages" },
      { kind: "text", text: " dans " },
      { kind: "code", text: "core/contracts" },
      { kind: "text", text: "." },
    ]);
  });

  it("keeps an unclosed marker as plain text", () => {
    expect(inlineRuns("**ouvert seulement")).toEqual([
      { kind: "text", text: "**ouvert seulement" },
    ]);
  });
});

describe("markdownBlocks", () => {
  it("keeps prose as one text block", () => {
    expect(markdownBlocks("une\ndeux")).toEqual([{ kind: "text", text: "une\ndeux" }]);
  });

  it("reads a pipe table with its header and rows", () => {
    const source =
      "Avant\n| Message | Verdict |\n|---|---|\n| session.delta | garder |\n| legacy | retirer |\nAprès";
    expect(markdownBlocks(source)).toEqual([
      { kind: "text", text: "Avant" },
      {
        kind: "table",
        title: "",
        header: ["Message", "Verdict"],
        rows: [
          ["session.delta", "garder"],
          ["legacy", "retirer"],
        ],
      },
      { kind: "text", text: "Après" },
    ]);
  });

  it.each([
    ["### Messages lus", "Messages lus"],
    ["**Messages lus**", "Messages lus"],
    ["## Lus par `tui`", "Lus par tui"],
  ])("gives the table the heading written just above it: %s", (line, title) => {
    expect(markdownBlocks(`Avant\n\n${line}\n\n| a |\n|---|\n| 1 |\n\nAprès`)).toEqual([
      { kind: "text", text: "Avant" },
      { kind: "table", title, header: ["a"], rows: [["1"]] },
      { kind: "text", text: "Après" },
    ]);
  });

  it("leaves an ordinary sentence above a table in the text", () => {
    expect(markdownBlocks("Il lit **23** messages\n\n| a |\n|---|")).toEqual([
      { kind: "text", text: "Il lit **23** messages" },
      { kind: "table", title: "", header: ["a"], rows: [] },
    ]);
  });

  it("does not read a line with a pipe and no separator as a table", () => {
    expect(markdownBlocks("a | b\nc")).toEqual([{ kind: "text", text: "a | b\nc" }]);
  });
});

describe("isCheck", () => {
  it.each(["✓", "✔", "✔\uFE0F", "✅"])("reads %s as a check mark", (cell) => {
    expect(isCheck(cell)).toBe(true);
  });

  it.each(["", "oui", "✓ garder", "✗"])("leaves %j as text", (cell) => {
    expect(isCheck(cell)).toBe(false);
  });
});
