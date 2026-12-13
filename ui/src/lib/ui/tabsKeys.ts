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

export function tabStopIndex(count: number, selected: number): number {
  return selected >= 0 && selected < count ? selected : 0;
}

export function selectsOnKey(key: string, selectOnEnter: boolean | undefined): boolean {
  return selectOnEnter === true && key === "Enter";
}

export function keyedSelection<Value>(
  current: Value | undefined,
  target: Value,
): Value | undefined {
  return current === target ? undefined : target;
}

export function tabElementId(group: string, tab: string): string {
  return `${group}-tab-${tab}`;
}

export function panelElementId(group: string): string {
  return `${group}-panel`;
}
