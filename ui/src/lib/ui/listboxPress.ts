import type { ListboxKeyPress } from "../../model/listbox";
import { isLaunchKey } from "../../model/newSession";

const fieldTags = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export type EditableTarget = Pick<HTMLElement, "tagName" | "isContentEditable">;

export type KeyboardPress = Pick<
  KeyboardEvent,
  "key" | "isComposing" | "altKey" | "ctrlKey" | "metaKey"
> & {
  readonly target: EventTarget | EditableTarget | null;
};

function isEditableTarget(target: EventTarget | EditableTarget): target is EditableTarget {
  return "tagName" in target;
}

export function isTextEntry(target: EventTarget | EditableTarget | null): boolean {
  if (target === null || !isEditableTarget(target)) {
    return false;
  }
  return target.isContentEditable || fieldTags.has(target.tagName);
}

export function listboxPressOf(event: KeyboardPress): ListboxKeyPress {
  return {
    key: event.key,
    isComposing: event.isComposing,
    inField: isTextEntry(event.target),
    modified: event.altKey || event.ctrlKey || event.metaKey,
    launch: isLaunchKey(event),
  };
}
