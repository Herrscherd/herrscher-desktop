import type { Translate } from "../i18n";
import { callOf, type VerbCall } from "../verbs/call";
import { sessionFollow, sessionUnfollow } from "../verbs/catalog";
import type { GatewayCheck } from "./gateways";
import { checkReady, oneOf } from "./health";
import type { DeviceRow } from "./privacy";
import { shellQuote } from "./shellQuote";
import { decodeJson, isRow, text } from "./wire";

export const terminalCommand = "herrscher";

export const followModes = ["mirror", "transfer"] as const;
export type FollowMode = (typeof followModes)[number];

export interface GatewayRow {
  name: string;
  title: string;
  ready: boolean;
  bound: boolean;
}

export function followCall(name: string, gateway: string, mode: FollowMode): VerbCall {
  return callOf(sessionFollow, { name, gateway, mode, level: "all" });
}

export function unfollowCall(name: string, gateway: string): VerbCall {
  return callOf(sessionUnfollow, { name, gateway });
}

export function attachCommand(name: string): string {
  return `${terminalCommand} attach ${shellQuote(name)}`;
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

export interface SubLineState {
  reply: FollowReply | null;
  bound: boolean;
  ready: boolean;
}

const nextStart = "next-start";

export function followSubLine(state: SubLineState, translate: Translate): string {
  const level = state.reply?.level ?? null;
  const startsNextTime = state.reply?.appliesAt === nextStart;
  if (level !== null && startsNextTime) {
    return translate("follow.levelAndNextStart", {
      level: translate(`follow.level.${level}`),
      applies: translate("follow.appliesNextStart"),
    });
  }
  if (level !== null) {
    return translate(`follow.level.${level}`);
  }
  if (startsNextTime) {
    return translate("follow.appliesNextStart");
  }
  if (state.bound) {
    return translate("follow.gatewayOn");
  }
  return translate(state.ready ? "follow.gatewayOff" : "follow.gatewayNotReady");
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

export function titleParts(title: string): { surface: string; channel: string } {
  const space = title.indexOf(" ");
  if (space === -1) {
    return { surface: title, channel: "" };
  }
  return { surface: title.slice(0, space), channel: title.slice(space + 1) };
}

export function phoneNames(devices: readonly DeviceRow[]): string[] {
  return devices.filter((device) => device.platform === "phone").map((device) => device.name);
}
