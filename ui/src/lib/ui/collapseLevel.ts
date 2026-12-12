export function firstFittingLevel(deepest: number, fits: (level: number) => boolean): number {
  for (let level = 0; level < deepest; level++) {
    if (fits(level)) {
      return level;
    }
  }
  return deepest;
}
