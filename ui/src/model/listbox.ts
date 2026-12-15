export function initialActive(count: number, selected: number): number {
  if (count === 0) {
    return -1;
  }
  return selected >= 0 && selected < count ? selected : 0;
}

export function stepActive(count: number, active: number, step: 1 | -1): number {
  if (count === 0) {
    return -1;
  }
  if (active < 0 || active >= count) {
    return step === 1 ? 0 : count - 1;
  }
  return (active + step + count) % count;
}

export type ListboxMoveAction = 1 | -1 | "first" | "last";

export type ListboxKeyAction = ListboxMoveAction | "choose";

export function listboxKeyAction(key: string): ListboxKeyAction | null {
  if (key === "ArrowDown") {
    return 1;
  }
  if (key === "ArrowUp") {
    return -1;
  }
  if (key === "Home") {
    return "first";
  }
  if (key === "End") {
    return "last";
  }
  if (key === "Enter") {
    return "choose";
  }
  return null;
}

export interface KeyTarget {
  tagName: string;
  inputType: string;
}

export function isNativeChoice(target: KeyTarget): boolean {
  return (
    target.tagName === "BUTTON" || (target.tagName === "INPUT" && target.inputType === "radio")
  );
}

export function moveActive(count: number, active: number, action: ListboxMoveAction): number {
  if (action === "first") {
    return initialActive(count, 0);
  }
  if (action === "last") {
    return initialActive(count, count - 1);
  }
  return stepActive(count, active, action);
}

export function moveEnabledActive(
  enabled: readonly boolean[],
  active: number,
  action: ListboxMoveAction,
): number {
  const count = enabled.length;
  if (action === "first") {
    return enabled.indexOf(true);
  }
  if (action === "last") {
    return enabled.lastIndexOf(true);
  }
  const origin = active >= 0 && active < count ? active : action === 1 ? -1 : count;
  for (let distance = 1; distance <= count; distance++) {
    const candidate = (((origin + action * distance) % count) + count) % count;
    if (enabled[candidate]) {
      return candidate;
    }
  }
  return -1;
}
