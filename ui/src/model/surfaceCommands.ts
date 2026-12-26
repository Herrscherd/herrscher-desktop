import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { pluginAct, pluginCall } from "../verbs/call";
import type { BrowserAction } from "./sessionSurfaces";

export function driveBrowser(
  name: string,
  action: BrowserAction,
  language: Language,
): Promise<Failure | null> {
  return pluginAct(pluginCall(["session", "browser", action], { name }, false), language);
}

export function openTerminal(name: string, language: Language): Promise<Failure | null> {
  return pluginAct(pluginCall(["session", "terminal", "open"], { name }, false), language);
}
