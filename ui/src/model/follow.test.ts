import { describe, expect, it } from "vitest";
import { followButton, followSurfaces, gatewayTitle, surfaceKey, terminalCommand } from "./follow";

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

describe("followButton", () => {
  it("an inactive gateway is absent from the trigger but kept in the menu rows", () => {
    const button = followButton(["discord", "telegram"], ["discord"]);
    expect(button.gateways).toEqual(["discord"]);
    expect(button.surfaces.map(surfaceKey)).toEqual([
      "here",
      "gateway:discord",
      "gateway:telegram",
      "terminal",
    ]);
  });

  it("shows no gateway in the trigger when none follows, while the menu keeps the configured ones", () => {
    const button = followButton(["discord"], []);
    expect(button.gateways).toEqual([]);
    expect(button.surfaces.map(surfaceKey)).toEqual(["here", "gateway:discord", "terminal"]);
  });

  it("keeps a following gateway in the menu even when it is not configured", () => {
    expect(followButton([], ["discord"]).surfaces.map(surfaceKey)).toEqual([
      "here",
      "gateway:discord",
      "terminal",
    ]);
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
