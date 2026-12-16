import { describe, expect, it } from "vitest";
import {
  followedGateways,
  followSurfaces,
  gatewayTitle,
  surfaceKey,
  terminalCommand,
} from "./follow";

describe("followSurfaces", () => {
  it("lists this app first, then each gateway in order, then the terminal", () => {
    expect(followSurfaces(["discord", "telegram"])).toEqual([
      { kind: "here" },
      { kind: "gateway", name: "discord" },
      { kind: "gateway", name: "telegram" },
      { kind: "terminal", command: "herrscher" },
    ]);
  });

  it("keeps this app and the terminal when no gateway follows", () => {
    expect(followSurfaces([])).toEqual([
      { kind: "here" },
      { kind: "terminal", command: terminalCommand },
    ]);
  });

  it("lists a repeated gateway once", () => {
    expect(followSurfaces(["discord", "discord"]).map(surfaceKey)).toEqual([
      "here",
      "gateway:discord",
      "terminal",
    ]);
  });

  it("drops a blank gateway name", () => {
    expect(followSurfaces(["", "telegram"]).map(surfaceKey)).toEqual([
      "here",
      "gateway:telegram",
      "terminal",
    ]);
  });
});

describe("followedGateways", () => {
  it("keeps the followed gateway of the session as the trigger's only gateway", () => {
    expect(followedGateways(["discord"])).toEqual(["discord"]);
  });

  it("is empty when no gateway follows", () => {
    expect(followedGateways([])).toEqual([]);
  });

  it("lists a repeated gateway once and drops a blank name", () => {
    expect(followedGateways(["discord", "", "discord"])).toEqual(["discord"]);
  });
});

describe("surfaceKey", () => {
  it("tells a gateway named like another surface apart from that surface", () => {
    expect(surfaceKey({ kind: "gateway", name: "here" })).not.toBe(surfaceKey({ kind: "here" }));
  });
});

describe("gatewayTitle", () => {
  it("capitalises the first letter of a gateway name", () => {
    expect(gatewayTitle("discord")).toBe("Discord");
  });

  it("leaves the rest of the name as it is", () => {
    expect(gatewayTitle("tgBridge")).toBe("TgBridge");
  });

  it("returns an empty name unchanged", () => {
    expect(gatewayTitle("")).toBe("");
  });
});
