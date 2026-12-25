interface VerticalSpan {
  top: number;
  bottom: number;
}

export function popoverTop(
  anchor: VerticalSpan,
  height: number,
  viewport: number,
  gap: number,
  edge: number,
): number {
  const below = anchor.bottom + gap;
  const above = anchor.top - gap - height;
  return below + height > viewport - edge && above >= edge ? above : below;
}
