import type { Focusable } from "../lib/ui/focusReturn";

export type NavFocusTarget = "toggle" | "activeItem";

export interface NavSnapshot {
  open: boolean;
  stacked: boolean;
}

export interface NavReconciliation {
  open: boolean;
  focus: NavFocusTarget | null;
}

export function toggledNavOpen(open: boolean): boolean {
  return !open;
}

export interface NavFocusables<T extends Focusable> {
  readonly toggle: T | undefined;
  readonly activeItem: T | undefined;
}

export function navFocusTarget(stacked: boolean): NavFocusTarget {
  return stacked ? "toggle" : "activeItem";
}

export function focusNav<T extends Focusable>(
  target: NavFocusTarget,
  elements: NavFocusables<T>,
  options?: FocusOptions,
): void {
  (target === "toggle" ? elements.toggle : elements.activeItem)?.focus(options);
}

export function placeNavFocusQuietly<T extends Focusable>(
  target: NavFocusTarget,
  elements: NavFocusables<T>,
): void {
  focusNav(target, elements, { focusVisible: false });
}

export function afterEscape(navOpen: boolean): { leaveSettings: boolean; navOpen: boolean } {
  return { leaveSettings: !navOpen, navOpen: false };
}

export function reconcileNav(
  previous: NavSnapshot,
  current: NavSnapshot,
  focusLost: boolean,
): NavReconciliation {
  const layoutChanged = previous.stacked !== current.stacked;
  const open = layoutChanged ? false : current.open;
  const closed = previous.open && !open;
  const focus = (layoutChanged || closed) && focusLost ? navFocusTarget(current.stacked) : null;
  return { open, focus };
}
