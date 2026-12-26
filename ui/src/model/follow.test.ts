import { describe, expect, it } from "vitest";
import { argvOf } from "../verbs/argv";
import { argvOfCall } from "../verbs/call";
import {
  attachCommand,
  followCall,
  followReplyOf,
  followSubLine,
  gatewayRows,
  phonePairCall,
  phoneSubLine,
  titleParts,
  unfollowCall,
} from "./follow";
import type { FollowPlace } from "./followPlace";
import type { GatewayCheck } from "./gateways";
import { readingOutcome } from "./listing";
import type { DeviceListing } from "./privacy";

const check = (name: string, state: GatewayCheck["state"]): GatewayCheck => ({
  name,
  displayName: name.toUpperCase(),
  state,
  account: "",
  detail: null,
});

const row = (name: string, follow: FollowPlace | null = null) => ({
  name,
  title: name,
  ready: true,
  bound: false,
  follow,
});

const place = (fields: Partial<FollowPlace> = {}): FollowPlace => ({
  gateway: "discord",
  place: "",
  threadCreatedAt: null,
  level: null,
  ...fields,
});

const translate = (key: string, params?: Record<string, string | number>) =>
  params === undefined ? key : `${key}(${Object.values(params).join("|")})`;

describe("argv émis par le suivi d'une session", () => {
  it("follows the session on a gateway at the all level", () => {
    const call = followCall("hr-286", row("discord"), "transfer");
    expect(argvOf(call.verb, call.input)).toEqual([
      "session",
      "follow",
      "--name=hr-286",
      "--gateway=discord",
      "--mode=transfer",
      "--level=all",
    ]);
  });

  it("stops following the session on the gateway", () => {
    const call = unfollowCall("hr-286", "discord");
    expect(argvOf(call.verb, call.input)).toEqual([
      "session",
      "unfollow",
      "--name=hr-286",
      "--gateway=discord",
    ]);
  });
});

describe("attachCommand", () => {
  it("shows the terminal command that attaches the session", () => {
    expect(attachCommand("hr-286")).toBe("herrscher attach hr-286");
  });

  it("quotes a session name that holds a space or an apostrophe", () => {
    expect(attachCommand("l'équipe alpha")).toBe("herrscher attach 'l'\\''équipe alpha'");
  });
});

describe("followReplyOf", () => {
  it("reads appliesAt and the level of the gateway from the reply", () => {
    expect(followReplyOf('{"appliesAt":"next-start","level":"agreements"}')).toEqual({
      appliesAt: "next-start",
      level: "agreements",
    });
  });

  it("keeps an unknown level out of the reply", () => {
    expect(followReplyOf('{"appliesAt":"now","level":"tout"}')).toEqual({
      appliesAt: "now",
      level: null,
    });
  });

  it("reads the text of a done reply, as the other readers do", () => {
    const outcome = {
      ok: true as const,
      reply: {
        kind: "done" as const,
        text: '{"appliesAt":"next-start"}',
        notice: null,
        output: null,
      },
    };
    expect(readingOutcome(outcome, followReplyOf, "session follow")).toEqual({
      ok: true,
      value: { appliesAt: "next-start", level: null },
    });
  });

  it("returns null when the reply is not a JSON object", () => {
    expect(followReplyOf("suivi")).toBeNull();
    expect(followReplyOf("5")).toBeNull();
  });
});

describe("followSubLine", () => {
  const subLine = (state: Partial<Parameters<typeof followSubLine>[0]>) =>
    followSubLine(
      { reply: null, bound: false, ready: true, follow: null, ...state },
      "fr",
      translate,
    );
  const bothReply = { appliesAt: "next-start", level: "agreements" as const };

  it("joins the level and the next start when both are known, whether the gateway is followed or not", () => {
    for (const bound of [false, true]) {
      expect(subLine({ reply: bothReply, bound })).toBe(
        "follow.levelAndNextStart(follow.level.agreements|follow.appliesNextStart)",
      );
    }
  });

  it("shows the level alone when the reply carries no next start", () => {
    expect(subLine({ reply: { appliesAt: "now", level: "all" }, ready: false })).toBe(
      "follow.level.all",
    );
  });

  it("shows the next start alone when the reply carries no level", () => {
    expect(subLine({ reply: { appliesAt: "next-start", level: null }, bound: true })).toBe(
      "follow.appliesNextStart",
    );
  });

  it("falls back on the state of the gateway without a reply", () => {
    expect(subLine({ bound: true })).toBe("follow.gatewayOn");
    expect(subLine({})).toBe("follow.gatewayOff");
    expect(subLine({ ready: false })).toBe("follow.gatewayNotReady");
  });

  it("dit où la session est suivie, et depuis quand son fil existe", () => {
    const thread = new Date(2026, 11, 16, 14, 2).getTime();
    expect(subLine({ bound: true, follow: place({ place: "Studio" }) })).toBe("Studio");
    expect(
      subLine({ bound: true, follow: place({ place: "Studio", threadCreatedAt: thread }) }),
    ).toBe("follow.placeAndThread(Studio|14:02)");
    expect(subLine({ bound: true, follow: place() })).toBe("follow.gatewayOn");
  });

  it("annonce le niveau retenu d'une passerelle prête mais pas encore suivie", () => {
    const follow = place({ level: "agreements" });
    expect(subLine({ follow })).toBe("follow.level.agreements");
    expect(subLine({ follow, ready: false })).toBe("follow.gatewayNotReady");
  });
});

describe("titleParts", () => {
  it("sépare la surface de son canal ou de son handle", () => {
    expect(titleParts("Discord #protocole")).toEqual({ surface: "Discord", channel: "#protocole" });
    expect(titleParts("Telegram @herrscher_bot")).toEqual({
      surface: "Telegram",
      channel: "@herrscher_bot",
    });
  });

  it("garde un titre sans canal entier", () => {
    expect(titleParts("slack")).toEqual({ surface: "slack", channel: "" });
  });
});

describe("gatewayRows", () => {
  it("lists the installed gateways, then a bound one missing from them", () => {
    const rows = gatewayRows([check("discord", "ok"), check("telegram", "down")], ["slack"]);
    expect(rows).toEqual([
      { name: "discord", title: "DISCORD", ready: true, bound: false, follow: null },
      { name: "telegram", title: "TELEGRAM", ready: false, bound: false, follow: null },
      { name: "slack", title: "slack", ready: false, bound: true, follow: null },
    ]);
  });

  it("marks a gateway bound to the session", () => {
    expect(gatewayRows([check("discord", "ok")], ["discord"])).toEqual([
      { name: "discord", title: "DISCORD", ready: true, bound: true, follow: null },
    ]);
  });

  it("drops blank and repeated names", () => {
    expect(
      gatewayRows([check("discord", "ok"), check("discord", "ok")], ["", "discord"]).map(
        (row) => row.name,
      ),
    ).toEqual(["discord"]);
  });
});

describe("phoneSubLine", () => {
  const device = (name: string, platform: "computer" | "phone") => ({
    id: name,
    name,
    role: "",
    status: "active" as const,
    route: "tailnet" as const,
    platform,
    login: "",
    node: "",
    lastSeen: null,
    certificate: "valid" as const,
    certExpiresAt: null,
  });
  const listing = (devices: DeviceListing["devices"], linkSeconds?: number): DeviceListing => ({
    devices,
    pending: null,
    ...(linkSeconds === undefined ? {} : { linkSeconds }),
  });
  const paired = [device("portable", "computer"), device("Pixel 9", "phone")];

  it("ne nomme que les téléphones appairés", () => {
    expect(phoneSubLine(listing(paired), translate)).toBe("follow.phonePaired(Pixel 9)");
    expect(phoneSubLine(listing([device("portable", "computer")], 86_400), translate)).toBe(
      "follow.phoneNone",
    );
  });

  it("ajoute la durée du lien quand le démon la donne", () => {
    expect(phoneSubLine(listing(paired, 86_400), translate)).toBe(
      "follow.phonePairedLink(Pixel 9|24)",
    );
    expect(phoneSubLine(listing(paired, 3600), translate)).toBe(
      "follow.phonePairedLink(Pixel 9|1)",
    );
  });

  it("donne en minutes un lien de moins d'une heure, jamais zéro", () => {
    expect(phoneSubLine(listing(paired, 900), translate)).toBe(
      "follow.phonePairedLinkMinutes(Pixel 9|15)",
    );
    expect(phoneSubLine(listing(paired, 20), translate)).toBe(
      "follow.phonePairedLinkMinutes(Pixel 9|1)",
    );
  });
});

describe("argv", () => {
  const followArgv = (...args: Parameters<typeof followCall>) => argvOfCall(followCall(...args));
  const unfollowArgv = (...args: Parameters<typeof unfollowCall>) =>
    argvOfCall(unfollowCall(...args));

  it("names the session and the gateway it stops", () => {
    expect(unfollowArgv("hr-286", "discord")).toEqual([
      "session",
      "unfollow",
      "--name=hr-286",
      "--gateway=discord",
    ]);
  });

  it("names the session, the gateway and the mode", () => {
    expect(followArgv("hr-286", row("discord"), "transfer")).toEqual([
      "session",
      "follow",
      "--name=hr-286",
      "--gateway=discord",
      "--mode=transfer",
      "--level=all",
    ]);
  });

  it("reprend le niveau retenu pour la passerelle", () => {
    const saved = row("telegram", place({ gateway: "telegram", level: "agreements" }));
    expect(followArgv("hr-286", saved, "mirror")).toContain("--level=agreements");
  });

  it("appaire un téléphone sans imposer de rôle", () => {
    expect(argvOfCall(phonePairCall("Téléphone"))).toEqual([
      "device",
      "pair",
      "--name=Téléphone",
      "--platform=phone",
    ]);
  });
});
