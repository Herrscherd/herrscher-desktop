import type { ListboxKeyPress } from "../../model/listbox";

const fieldTags = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export function isTextEntry(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement && (target.isContentEditable || fieldTags.has(target.tagName))
  );
}

export function listboxPressOf(event: KeyboardEvent): ListboxKeyPress {
  return {
    key: event.key,
    isComposing: event.isComposing,
    inField: isTextEntry(event.target),
    modified: event.altKey || event.ctrlKey || event.metaKey,
  };
}
