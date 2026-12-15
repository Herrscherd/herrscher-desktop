import type { GatewayCheck } from "./gateways";
import { checkReady } from "./health";
import type { DeviceRow } from "./privacy";

export const followModes = ["mirror", "transfer"] as const;
export type FollowMode = (typeof followModes)[number];

export interface GatewayRow {
  name: string;
  title: string;
  ready: boolean;
  bound: boolean;
}

export function followArgv(name: string, gateway: string, mode: FollowMode): string[] {
  return [
    "session",
    "follow",
    `--name=${name}`,
    `--gateway=${gateway}`,
    `--mode=${mode}`,
    "--level=all",
  ];
}

export function unfollowArgv(name: string, gateway: string): string[] {
  return ["session", "unfollow", `--name=${name}`, `--gateway=${gateway}`];
}

const plainShellWord = /^[A-Za-z0-9_.:@%+=,/-]+$/;

export function shellQuote(word: string): string {
  if (plainShellWord.test(word)) {
    return word;
  }
  return `'${word.replaceAll("'", `'\\''`)}'`;
}

export function attachCommand(name: string): string {
  return `herrscher attach ${shellQuote(name)}`;
}

export function appliesAtOf(output: string | null): string | null {
  if (output === null) {
    return null;
  }
  try {
    const decoded: unknown = JSON.parse(output);
    if (typeof decoded !== "object" || decoded === null || !("appliesAt" in decoded)) {
      return null;
    }
    return typeof decoded.appliesAt === "string" ? decoded.appliesAt : null;
  } catch {
    return null;
  }
}

export function gatewayRows(
  installed: readonly GatewayCheck[],
  bound: readonly string[],
): GatewayRow[] {
  const names = [...new Set([...installed.map((check) => check.name), ...bound])].filter(
    (name) => name !== "",
  );
  return names.map((name) => {
    const check = installed.find((candidate) => candidate.name === name);
    return {
      name,
      title: check?.displayName || name,
      ready: check !== undefined && checkReady(check.state),
      bound: bound.includes(name),
    };
  });
}

export function phoneNames(devices: readonly DeviceRow[]): string[] {
  return devices.filter((device) => device.platform === "phone").map((device) => device.name);
}
