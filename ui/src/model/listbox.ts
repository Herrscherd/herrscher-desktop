import { viewKeys } from "./commandShortcuts";

export type ListboxMoveAction = 1 | -1 | "first" | "last";

export type ListboxKeyAction = ListboxMoveAction | "choose";

export interface ListboxKeyPress {
  readonly key: string;
  readonly isComposing: boolean;
  readonly inField: boolean;
  readonly modified: boolean;
  readonly launch: boolean;
}

export type ReviewKeyAction = ListboxMoveAction | "launch" | "comment";

export interface ReviewKeyContext {
  readonly count: number;
  readonly dialogOpen: boolean;
  readonly canOpenPullRequest: boolean;
  readonly canComment: boolean;
}

const alwaysKeyActions = new Map<string, ListboxKeyAction>([
  ["ArrowDown", 1],
  ["ArrowUp", -1],
  ["Enter", "choose"],
]);

const outsideFieldKeyActions = new Map<string, ListboxKeyAction>([
  ["Home", "first"],
  ["End", "last"],
]);

const letterKeyActions = new Map<string, ListboxMoveAction>([
  [viewKeys.reviewNext.toLowerCase(), 1],
  [viewKeys.reviewPrevious.toLowerCase(), -1],
]);

export function listboxKeyAction(press: ListboxKeyPress): ListboxKeyAction | null {
  if (press.isComposing) {
    return null;
  }
  const always = alwaysKeyActions.get(press.key);
  if (always !== undefined) {
    return always;
  }
  if (press.inField) {
    return null;
  }
  const outside = outsideFieldKeyActions.get(press.key);
  if (outside !== undefined) {
    return outside;
  }
  if (press.modified) {
    return null;
  }
  return letterKeyActions.get(press.key) ?? null;
}

export function reviewKeyAction(
  press: ListboxKeyPress,
  context: ReviewKeyContext,
): ReviewKeyAction | null {
  if (press.isComposing) {
    return null;
  }
  if (press.launch) {
    return press.inField || context.dialogOpen || !context.canOpenPullRequest ? null : "launch";
  }
  if (press.inField || press.modified) {
    return null;
  }
  if (context.dialogOpen || context.count === 0) {
    return null;
  }
  if (press.key === viewKeys.reviewComment.toLowerCase()) {
    return context.canComment ? "comment" : null;
  }
  return letterKeyActions.get(press.key) ?? null;
}

export function moveEnabledActive(
  enabled: readonly boolean[],
  active: number,
  action: ListboxMoveAction,
  wrap = true,
): number {
  return moveSlots(enabled.length, (index) => enabled[index] === true, active, action, wrap);
}

export function moveActive(
  count: number,
  active: number,
  action: ListboxMoveAction,
  wrap = true,
): number {
  return moveSlots(count, () => true, active, action, wrap);
}

function moveSlots(
  count: number,
  isEnabled: (index: number) => boolean,
  active: number,
  action: ListboxMoveAction,
  wrap: boolean,
): number {
  if (action === "first") {
    return firstEnabledSlot(count, isEnabled);
  }
  if (action === "last") {
    return lastEnabledSlot(count, isEnabled);
  }
  const origin = active >= 0 && active < count ? active : action === 1 ? -1 : count;
  for (let distance = 1; distance <= count; distance++) {
    const raw = origin + action * distance;
    if (!wrap && (raw < 0 || raw >= count)) {
      break;
    }
    const candidate = ((raw % count) + count) % count;
    if (isEnabled(candidate)) {
      return candidate;
    }
  }
  if (!wrap && active >= 0 && active < count && isEnabled(active)) {
    return active;
  }
  return -1;
}

function firstEnabledSlot(count: number, isEnabled: (index: number) => boolean): number {
  for (let index = 0; index < count; index++) {
    if (isEnabled(index)) {
      return index;
    }
  }
  return -1;
}

function lastEnabledSlot(count: number, isEnabled: (index: number) => boolean): number {
  for (let index = count - 1; index >= 0; index--) {
    if (isEnabled(index)) {
      return index;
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
