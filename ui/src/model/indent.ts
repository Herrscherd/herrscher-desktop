const indentStep = 16;

export function indentPixels(depth: number): number {
  return Math.max(0, depth - 1) * indentStep;
}
