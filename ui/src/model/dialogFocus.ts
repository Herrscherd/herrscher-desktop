export interface KeyPress {
  key: string;
  isComposing: boolean;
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
  return !press.isComposing && press.key === "Escape";
}

export function keepsFocusOnPress(onControl: boolean): boolean {
  return !onControl;
}
