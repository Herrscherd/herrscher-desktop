export interface GlyphBox {
  start: number;
  end: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function outside(low: number, high: number, value: number): number {
  return Math.max(low - value, value - high, 0);
}

export function offsetNearest(boxes: readonly GlyphBox[], x: number, y: number): number {
  const nearest = boxes.reduce<{ box: GlyphBox; down: number; across: number } | null>(
    (best, box) => {
      const down = outside(box.top, box.bottom, y);
      const across = outside(box.left, box.right, x);
      const closer =
        best === null || down < best.down || (down === best.down && across < best.across);
      return closer ? { box, down, across } : best;
    },
    null,
  );
  if (nearest === null) {
    return 0;
  }
  const { box } = nearest;
  return x < (box.left + box.right) / 2 ? box.start : box.end;
}

function boxOf(rect: DOMRect, start: number, end: number): GlyphBox {
  const { left, right, top, bottom } = rect;
  return { start, end, left, right, top, bottom };
}

export function glyphBoxes(mirror: HTMLElement): GlyphBox[] {
  return [...mirror.querySelectorAll<HTMLElement>("[data-start]")].flatMap((piece) => {
    const start = Number(piece.dataset.start);
    if (piece.dataset.end !== undefined) {
      return [boxOf(piece.getBoundingClientRect(), start, Number(piece.dataset.end))];
    }
    const node = piece.firstChild;
    if (!(node instanceof Text)) {
      return [];
    }
    return Array.from({ length: node.length }, (_, index) => {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      return boxOf(range.getBoundingClientRect(), start + index, start + index + 1);
    });
  });
}

export function wordAround(text: string, offset: number): { start: number; end: number } {
  const before = /[\p{L}\p{N}_]*$/u.exec(text.slice(0, offset))?.[0] ?? "";
  const after = /^[\p{L}\p{N}_]*/u.exec(text.slice(offset))?.[0] ?? "";
  return { start: offset - before.length, end: offset + after.length };
}
