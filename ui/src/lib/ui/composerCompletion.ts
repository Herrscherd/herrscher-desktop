import type { IconGlyph } from "./icons";
import type { Tone } from "./tone";

export type ComposerMark =
  | { kind: "draft"; start: number; end: number }
  | { kind: "reference"; start: number; end: number; glyph: IconGlyph; tone: Tone };

export interface ComposerCompletion {
  readonly open: boolean;
  readonly listId: string;
  readonly activeId: string | undefined;
  readonly marks: readonly ComposerMark[];
  keydown(event: KeyboardEvent): boolean;
  written(caret: number): void;
  moved(caret: number): void;
}

export type ComposerPiece =
  | { kind: "text"; start: number; text: string; draft: boolean; selected: boolean }
  | {
      kind: "reference";
      start: number;
      end: number;
      mark: ComposerMark & { kind: "reference" };
      text: string;
      selected: boolean;
    }
  | { kind: "caret"; start: number };

export interface ComposerSelection {
  start: number;
  end: number;
  caret: number | null;
}

export function composerPieces(
  text: string,
  marks: readonly ComposerMark[],
  { start, end, caret }: ComposerSelection,
): ComposerPiece[] {
  const cuts = new Set([0, text.length, start, end]);
  for (const mark of marks) {
    cuts.add(mark.start);
    cuts.add(mark.end);
  }
  const inside = (position: number) =>
    marks.some((mark) => mark.kind === "reference" && position > mark.start && position < mark.end);
  const bounds = [...cuts]
    .filter((position) => position <= text.length && !inside(position))
    .sort((left, right) => left - right);
  const caretShown =
    caret === null
      ? null
      : (marks.find((mark) => mark.kind === "reference" && caret > mark.start && caret < mark.end)
          ?.end ?? caret);
  const pieces: ComposerPiece[] = [];
  bounds.forEach((from, index) => {
    if (from === caretShown) {
      pieces.push({ kind: "caret", start: from });
    }
    const to = bounds[index + 1];
    if (to === undefined) {
      return;
    }
    const mark = marks.find((each) => each.start <= from && to <= each.end);
    const selected = start < end && from < end && to > start;
    const piece = { start: from, text: text.slice(from, to), selected };
    pieces.push(
      mark?.kind === "reference"
        ? { ...piece, kind: "reference", end: to, mark }
        : { ...piece, kind: "text", draft: mark !== undefined },
    );
  });
  return pieces;
}
