import { type ComposedPress, isComposed } from "./composition";

export interface KeyPress extends ComposedPress {
  key: string;
}

export interface FocusCandidate {
  tag: string;
  disabled: boolean;
  tabindex: string | null;
}

const nativeControls = new Set(["button", "input", "select", "textarea"]);

export function isTabStop(candidate: FocusCandidate): boolean {
  if (candidate.tabindex === "-1") {
    return false;
  }
  if (nativeControls.has(candidate.tag)) {
    return !candidate.disabled;
  }
  return candidate.tabindex !== null;
}

export function focusTrapTarget(count: number, current: number, backward: boolean): number | null {
  if (count === 0) {
    return null;
  }
  const last = count - 1;
  if (current < 0) {
    return backward ? last : 0;
  }
  if (backward && current === 0) {
    return last;
  }
  if (!backward && current === last) {
    return 0;
  }
  return null;
}

export function dismissesOnKey(press: KeyPress): boolean {
  return !isComposed(press) && press.key === "Escape";
}

export function keepsFocusOnPress(onControl: boolean): boolean {
  return !onControl;
}
