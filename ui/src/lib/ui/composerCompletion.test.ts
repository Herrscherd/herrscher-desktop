import { describe, expect, it } from "vitest";
import { type ComposerMark, composerPieces } from "./composerCompletion";
import { Check } from "./icons";
import { type GlyphBox, offsetNearest, wordAround } from "./mirrorHit";

const text = "#97 et #28 fin";
const marks: ComposerMark[] = [
  { kind: "reference", start: 0, end: 3, glyph: Check, tone: "merged" },
  { kind: "draft", start: 7, end: 10 },
];

function shown(start: number, end = start, caret: number | null = null) {
  return composerPieces(text, marks, { start, end, caret }).map((piece) =>
    piece.kind === "caret"
      ? "|"
      : `${piece.kind === "reference" ? "R" : piece.draft ? "D" : "T"}${piece.selected ? "*" : ""}:${piece.text}`,
  );
}

describe("composerPieces", () => {
  it("cuts the text at its marks and at the caret", () => {
    expect(shown(10, 10, 10)).toEqual(["R:#97", "T: et ", "D:#28", "|", "T: fin"]);
  });

  it("draws the caret after a reference it falls inside of", () => {
    expect(shown(1, 1, 1)).toEqual(["R:#97", "|", "T: et ", "D:#28", "T: fin"]);
  });

  it("marks what is selected, a touched reference as a whole", () => {
    expect(shown(2, 5)).toEqual(["R*:#97", "T*: e", "T:t ", "D:#28", "T: fin"]);
  });

  it("still shows the caret of an empty text", () => {
    expect(composerPieces("", [], { start: 0, end: 0, caret: 0 })).toEqual([
      { kind: "caret", start: 0 },
    ]);
  });
});

describe("offsetNearest", () => {
  const box = (start: number, left: number, top: number): GlyphBox => ({
    start,
    end: start + 1,
    left,
    right: left + 10,
    top,
    bottom: top + 20,
  });
  const boxes = [box(0, 0, 0), box(1, 10, 0), box(2, 0, 20)];

  it("picks the closer edge of the glyph under the pointer", () => {
    expect(offsetNearest(boxes, 13, 5)).toBe(1);
    expect(offsetNearest(boxes, 17, 5)).toBe(2);
  });

  it("keeps to the line of the pointer past its end", () => {
    expect(offsetNearest(boxes, 90, 30)).toBe(3);
    expect(offsetNearest(boxes, 90, 5)).toBe(2);
  });
});

it("finds the word around an offset", () => {
  expect(wordAround("la réponse, oui", 5)).toEqual({ start: 3, end: 10 });
});
