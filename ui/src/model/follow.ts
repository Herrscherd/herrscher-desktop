import type { GatewayCheck } from "./gateways";
import { checkReady, oneOf } from "./health";
import type { DeviceRow } from "./privacy";
import { shellQuote } from "./shellQuote";
import { decodeJson, isRow, text } from "./wire";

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

export function attachCommand(name: string): string {
  return `herrscher attach ${shellQuote(name)}`;
}

export const followLevels = ["all", "agreements"] as const;
export type FollowLevel = (typeof followLevels)[number];

export interface FollowReply {
  appliesAt: string;
  level: FollowLevel | null;
}

export function followReplyOf(json: string): FollowReply | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  return {
    appliesAt: text(decoded, "appliesAt"),
    level: oneOf(text(decoded, "level"), followLevels),
  };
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
