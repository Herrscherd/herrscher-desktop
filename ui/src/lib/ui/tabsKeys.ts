export function nextTabIndex(index: number, count: number, key: string): number | null {
  if (count === 0) {
    return null;
  }
  if (key === "ArrowRight") {
    return (index + 1) % count;
  }
  if (key === "ArrowLeft") {
    return (index - 1 + count) % count;
  }
  return null;
}
