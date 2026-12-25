export const popoverEdgeGap = 8;
export const popoverAnchorGap = 6;

interface AnchorSpan {
  top: number;
  bottom: number;
}

export function popoverTop(
  anchor: AnchorSpan,
  height: number,
  windowHeight: number,
  anchorGap: number = popoverAnchorGap,
): number {
  const below = anchor.bottom + anchorGap;
  const lowest = windowHeight - height - popoverEdgeGap;
  if (below <= lowest) {
    return below;
  }
  const above = anchor.top - anchorGap - height;
  return above >= popoverEdgeGap ? above : Math.max(popoverEdgeGap, lowest);
}
