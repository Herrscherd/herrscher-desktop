import { type ComposedPress, isComposed } from "./composition";

interface ApprovalKeyPress extends ComposedPress {
  key: string;
  repeat: boolean;
  defaultPrevented: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

interface ApprovalPlace {
  page: EventTarget;
  conversation: EventTarget | null;
  threadBeside: boolean;
}

export function aimsAtApproval(focused: EventTarget | null, place: ApprovalPlace): boolean {
  return focused !== null && focused === (place.threadBeside ? place.conversation : place.page);
}

export function approvesByKey(press: ApprovalKeyPress, aimed: boolean): boolean {
  const modified = press.altKey || press.ctrlKey || press.metaKey || press.shiftKey;
  return (
    press.key === "Enter" &&
    aimed &&
    !modified &&
    !press.repeat &&
    !isComposed(press) &&
    !press.defaultPrevented
  );
}
