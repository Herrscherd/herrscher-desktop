import { describe, expect, it } from "vitest";
import {
  attachCommand,
  followArgv,
  followReplyOf,
  gatewayRows,
  phoneNames,
  unfollowArgv,
} from "./follow";
import type { GatewayCheck } from "./gateways";
import { readingOutcome } from "./listing";

const check = (name: string, state: GatewayCheck["state"]): GatewayCheck => ({
  name,
  displayName: name.toUpperCase(),
  state,
  account: "",
  detail: null,
});

describe("followArgv and unfollowArgv", () => {
  it("names the session, the gateway and the mode", () => {
    expect(followArgv("hr-286", "discord", "transfer")).toEqual([
      "session",
      "follow",
      "--name=hr-286",
      "--gateway=discord",
      "--mode=transfer",
      "--level=all",
    ]);
  });

  it("names the session and the gateway it stops", () => {
    expect(unfollowArgv("hr-286", "discord")).toEqual([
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

describe("gatewayRows", () => {
  it("lists the installed gateways, then a bound one missing from them", () => {
    const rows = gatewayRows([check("discord", "ok"), check("telegram", "down")], ["slack"]);
    expect(rows).toEqual([
      { name: "discord", title: "DISCORD", ready: true, bound: false },
      { name: "telegram", title: "TELEGRAM", ready: false, bound: false },
      { name: "slack", title: "slack", ready: false, bound: true },
    ]);
  });

  it("marks a gateway bound to the session", () => {
    expect(gatewayRows([check("discord", "ok")], ["discord"])).toEqual([
      { name: "discord", title: "DISCORD", ready: true, bound: true },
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

describe("phoneNames", () => {
  it("keeps the phones among the paired devices", () => {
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
    expect(phoneNames([device("portable", "computer"), device("Pixel 9", "phone")])).toEqual([
      "Pixel 9",
    ]);
    expect(phoneNames([])).toEqual([]);
  });
});
