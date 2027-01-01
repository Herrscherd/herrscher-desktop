import type { HostRow } from "./hosts";

export type HostAction = "start" | "check" | "accounts" | "move" | "share" | "provision" | "remove";

export function hostActions(host: HostRow): HostAction[] {
  if (host.local) {
    return ["move"];
  }
  return [
    ...(host.startable ? (["start"] as const) : []),
    "check",
    "accounts",
    "move",
    "share",
    "provision",
    "remove",
  ];
}
