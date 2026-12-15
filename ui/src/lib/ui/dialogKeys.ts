import { focusTrapTarget, isTabStop } from "../../model/dialogFocus";

const controls = "button, input, select, textarea";
const candidates = `${controls}, [tabindex]`;
const fields = "input, select, textarea";

function isFocusTarget(element: HTMLElement): boolean {
  return isTabStop({
    tag: element.tagName.toLowerCase(),
    disabled: element.matches(":disabled"),
    tabindex: element.getAttribute("tabindex"),
  });
}

export function focusTargetsOf(panel: HTMLElement): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>(candidates)].filter(isFocusTarget);
}

export function isFieldElement(element: HTMLElement): boolean {
  return element.matches(fields);
}

export function trapTab(
  event: KeyboardEvent,
  panel: HTMLElement | undefined,
  isTopLayer: () => boolean,
): void {
  if (!isTopLayer() || event.key !== "Tab" || panel === undefined) {
    return;
  }
  const targets = focusTargetsOf(panel);
  const active = document.activeElement;
  const current = active instanceof HTMLElement ? targets.indexOf(active) : -1;
  const next = focusTrapTarget(targets.length, current, event.shiftKey);
  if (next === null) {
    return;
  }
  event.preventDefault();
  targets[next]?.focus();
}

export function isOnControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(controls) !== null;
}
