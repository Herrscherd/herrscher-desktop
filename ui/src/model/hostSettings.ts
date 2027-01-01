import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { callFailure } from "../verbs/call";
import { type FullPolicy, type HostRow, setWhenFullCall } from "./hosts";

export type HostSetting =
  | "defaultHost"
  | "rule"
  | "whenFull"
  | "move"
  | "sessions"
  | "toolMemory"
  | "oneHeavyTool"
  | "onKilled";

const wholeCount = /^\d+$/;

export function parseSessionCap(typed: string): string | null {
  const cap = typed.trim();
  if (cap === "") {
    return "0";
  }
  return wholeCount.test(cap) ? cap : null;
}

export async function setSharedFullPolicy(
  remotes: readonly HostRow[],
  policy: FullPolicy,
  language: Language,
): Promise<Failure | null> {
  for (const host of remotes.filter((remote) => remote.whenFull !== policy)) {
    const failure = await callFailure(setWhenFullCall(host.name, policy), language);
    if (failure !== null) {
      return failure;
    }
  }
  return null;
}
