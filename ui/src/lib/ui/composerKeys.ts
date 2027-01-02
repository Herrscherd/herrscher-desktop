import { type ComposedPress, isComposed } from "../../model/composition";

export type ComposerKeyAction = "stop" | "submit" | "submitNow";

export interface KeyPress extends ComposedPress {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

export function composerKeyAction(press: KeyPress, stoppable: boolean): ComposerKeyAction | null {
  if (isComposed(press)) {
    return null;
  }
  if (press.key === "Escape" && stoppable) {
    return "stop";
  }
  if (press.key === "Enter" && !press.shiftKey) {
    return press.ctrlKey || press.metaKey ? "submitNow" : "submit";
  }
  return null;
}
