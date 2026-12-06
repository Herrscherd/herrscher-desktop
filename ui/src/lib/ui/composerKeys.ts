export type ComposerKeyAction = "stop" | "submit";

interface KeyPress {
  key: string;
  shiftKey: boolean;
  isComposing: boolean;
}

export function composerKeyAction(press: KeyPress, stoppable: boolean): ComposerKeyAction | null {
  if (press.isComposing) {
    return null;
  }
  if (press.key === "Escape" && stoppable) {
    return "stop";
  }
  if (press.key === "Enter" && !press.shiftKey) {
    return "submit";
  }
  return null;
}
