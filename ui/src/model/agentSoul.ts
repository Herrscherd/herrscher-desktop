export function changedLines(saved: string, draft: string): number[] {
  const before = saved.split("\n");
  const after = draft.split("\n");
  const total = Math.max(before.length, after.length);
  const changed: number[] = [];
  for (let index = 0; index < total; index++) {
    if (before[index] !== after[index]) {
      changed.push(index + 1);
    }
  }
  return changed;
}
