export function isDue(lastAt: number | null, everyMs: number, now: number): boolean {
  return lastAt === null || now - lastAt >= everyMs;
}
