export function densitySpace(steps: number): string {
  return `calc(${steps * 4}px * var(--density-scale, 1))`;
}
