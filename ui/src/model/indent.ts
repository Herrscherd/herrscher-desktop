const indentStep = 16;
const maxIndentedLevels = 4;

export function indentPixels(depth: number): number {
  return Math.min(Math.max(0, depth - 1), maxIndentedLevels) * indentStep;
}
