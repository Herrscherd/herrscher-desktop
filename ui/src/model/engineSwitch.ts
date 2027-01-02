import { type PluginCall, pluginCall } from "../verbs/call";
import { type DaemonVerb, verbAt } from "./commands";
import type { AccountLimits } from "./providers";

const switchPath = ["session", "switch"] as const;
const resumeParam = "resume";
const commandParam = "cmd";

export function announcesSwitchAndResume(verbs: readonly DaemonVerb[]): boolean {
  const params = verbAt(verbs, switchPath)?.params ?? [];
  return (
    params.some(({ name }) => name === resumeParam) &&
    !params.some(({ name, required }) => name === commandParam && required)
  );
}

export function switchAndResumeCall(name: string, vendor: string): PluginCall {
  return pluginCall(switchPath, { name, vendor, [resumeParam]: "true" }, false);
}

function isUsable({ status, connection, limits }: AccountLimits): boolean {
  return (
    status === "ready" &&
    connection === "connected" &&
    limits.every(({ usedPercent }) => usedPercent < 100)
  );
}

export function spareEngineOf(accounts: readonly AccountLimits[], current: string): string | null {
  return accounts.find((entry) => entry.vendor !== current && isUsable(entry))?.vendor ?? null;
}
