export type ListboxMoveAction = 1 | -1 | "first" | "last";

export type ListboxKeyAction = ListboxMoveAction | "choose";

export interface ListboxKeyPress {
  readonly key: string;
  readonly isComposing: boolean;
}

const keyActions = new Map<string, ListboxKeyAction>([
  ["ArrowDown", 1],
  ["ArrowUp", -1],
  ["Home", "first"],
  ["End", "last"],
  ["Enter", "choose"],
]);

export function listboxKeyAction(press: ListboxKeyPress): ListboxKeyAction | null {
  if (press.isComposing) {
    return null;
  }
  return keyActions.get(press.key) ?? null;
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

export interface ListboxOptionState {
  readonly id: string;
  readonly disabled: boolean;
  readonly selected: boolean;
}

export type ListboxStart = "selected" | "first" | "none";

export function resolveActiveId(
  options: readonly ListboxOptionState[],
  activeId: string | undefined,
  start: ListboxStart,
): string | undefined {
  const enabled = options.map((option) => !option.disabled);
  const activeIndex = options.findIndex((option) => option.id === activeId);
  if (activeIndex !== -1 && enabled[activeIndex]) {
    return activeId;
  }
  if (activeId !== undefined) {
    return optionIdAt(options, enabled.indexOf(true));
  }
  if (start === "none") {
    return undefined;
  }
  if (start === "first") {
    return optionIdAt(options, enabled.indexOf(true));
  }
  const selectedIndex = options.findIndex((option) => option.selected);
  const fromSelection =
    selectedIndex >= 0 && enabled[selectedIndex]
      ? selectedIndex
      : moveEnabledActive(enabled, selectedIndex, 1);
  return optionIdAt(options, fromSelection);
}

export function stepActiveId(
  options: readonly ListboxOptionState[],
  activeId: string | undefined,
  action: ListboxMoveAction,
): string | undefined {
  const enabled = options.map((option) => !option.disabled);
  const activeIndex = options.findIndex((option) => option.id === activeId);
  return optionIdAt(options, moveEnabledActive(enabled, activeIndex, action));
}

export function activateId(
  options: readonly ListboxOptionState[],
  activeId: string | undefined,
  id: string,
): string | undefined {
  const target = options.find((option) => option.id === id);
  return target === undefined || target.disabled ? activeId : id;
}

function optionIdAt(options: readonly ListboxOptionState[], index: number): string | undefined {
  return index === -1 ? undefined : options[index]?.id;
}
