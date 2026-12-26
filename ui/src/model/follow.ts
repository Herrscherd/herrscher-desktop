import type { Language, Translate } from "../i18n";
import { callOf, type VerbCall } from "../verbs/call";
import { devicePair, sessionFollow, sessionUnfollow } from "../verbs/catalog";
import { type FollowLevel, type FollowPlace, followLevels } from "./followPlace";
import type { GatewayCheck } from "./gateways";
import { checkReady, oneOf } from "./health";
import type { DeviceListing } from "./privacy";
import { shellQuote } from "./shellQuote";
import { clockOfDay } from "./time";
import { decodeJson, isRow, text } from "./wire";

export const terminalCommand = "herrscher";

export const followModes = ["mirror", "transfer"] as const;
export type FollowMode = (typeof followModes)[number];

export interface GatewayRow {
  name: string;
  title: string;
  ready: boolean;
  bound: boolean;
  follow: FollowPlace | null;
}

export function followCall(name: string, row: GatewayRow, mode: FollowMode): VerbCall {
  return callOf(sessionFollow, {
    name,
    gateway: row.name,
    mode,
    level: row.follow?.level ?? "all",
  });
}

export function phonePairCall(name: string): VerbCall {
  return callOf(devicePair, { name, platform: "phone" });
}

export function unfollowCall(name: string, gateway: string): VerbCall {
  return callOf(sessionUnfollow, { name, gateway });
}

export function attachCommand(name: string): string {
  return `${terminalCommand} attach ${shellQuote(name)}`;
}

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
  follow: FollowPlace | null;
}

const nextStart = "next-start";

function boundSubLine(follow: FollowPlace | null, language: Language, translate: Translate) {
  if (follow === null || follow.place === "") {
    return translate("follow.gatewayOn");
  }
  if (follow.threadCreatedAt === null) {
    return follow.place;
  }
  return translate("follow.placeAndThread", {
    place: follow.place,
    time: clockOfDay(follow.threadCreatedAt, language),
  });
}

export function followSubLine(
  state: SubLineState,
  language: Language,
  translate: Translate,
): string {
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
    return boundSubLine(state.follow, language, translate);
  }
  if (!state.ready) {
    return translate("follow.gatewayNotReady");
  }
  const saved = state.follow?.level ?? null;
  return translate(saved === null ? "follow.gatewayOff" : `follow.level.${saved}`);
}

export function gatewayRows(
  installed: readonly GatewayCheck[],
  bound: readonly string[],
  follows: readonly FollowPlace[] = [],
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
      follow: follows.find(({ gateway }) => gateway === name) ?? null,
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

const minuteSeconds = 60;
const hourSeconds = 3600;

export function phoneSubLine(listing: DeviceListing, translate: Translate): string {
  const phones = listing.devices.filter((device) => device.platform === "phone");
  if (phones.length === 0) {
    return translate("follow.phoneNone");
  }
  const names = phones.map((device) => device.name).join(", ");
  const seconds = listing.linkSeconds;
  if (seconds === undefined) {
    return translate("follow.phonePaired", { names });
  }
  return seconds < hourSeconds
    ? translate("follow.phonePairedLinkMinutes", {
        names,
        minutes: Math.max(1, Math.round(seconds / minuteSeconds)),
      })
    : translate("follow.phonePairedLink", { names, hours: Math.round(seconds / hourSeconds) });
}
