import { popoverAnchorGap, popoverEdgeGap } from "./popoverTop";

export type PopoverAlign = "start" | "center" | "end" | "lane";

interface Span {
  left: number;
  right: number;
}

export interface PopoverPlace {
  align: PopoverAlign;
  width: number;
  shift: number;
  anchor: Span;
  lane: number;
  column: Span;
  window: Span;
}

const laneInset = 12;
const laneFootHeight = 72;

export function laneSpan(lane: { bottom: number }): { top: number; bottom: number } {
  return { top: lane.bottom - laneFootHeight + popoverAnchorGap, bottom: lane.bottom };
}

function alignedLeft({ align, width, anchor, lane, column }: PopoverPlace): number {
  switch (align) {
    case "center":
      return column.left + (column.right - column.left - width) / 2;
    case "start":
      return anchor.left;
    case "end":
      return anchor.right - width;
    case "lane":
      return lane + laneInset;
  }
}

function within(bounds: Span, left: number, width: number): number {
  const furthest = bounds.right - width - popoverEdgeGap;
  return Math.max(bounds.left + popoverEdgeGap, Math.min(left, furthest));
}

export function popoverLeft(place: PopoverPlace): number {
  const { column, width, shift, window } = place;
  return within(window, within(column, alignedLeft(place) + shift, width), width);
}
