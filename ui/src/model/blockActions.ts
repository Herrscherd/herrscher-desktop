import { pluginText } from "./blockText";

export function needsConfirmation(action: { opens: string; run: string[] }): boolean {
  return action.opens === "" && action.run.length > 0;
}

export function confirmationText(
  action: { label: string; confirm: string },
  translate: (key: string) => string,
  generic: (label: string) => string,
): string {
  const declared = pluginText(action.confirm, translate);
  return declared !== "" ? declared : generic(pluginText(action.label, translate));
}

export function mayStartAction(running: boolean): boolean {
  return !running;
}
