import { describe, expect, it } from "vitest";
import {
  followSurfaces,
  gatewayTitle,
  nextSurfaceIndex,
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

describe("nextSurfaceIndex", () => {
  it("moves down one surface at a time", () => {
    expect(nextSurfaceIndex(0, 3, "ArrowDown")).toBe(1);
    expect(nextSurfaceIndex(1, 3, "ArrowDown")).toBe(2);
  });

  it("wraps from the last surface back to the first going down", () => {
    expect(nextSurfaceIndex(2, 3, "ArrowDown")).toBe(0);
  });

  it("moves up one surface at a time", () => {
    expect(nextSurfaceIndex(2, 3, "ArrowUp")).toBe(1);
  });

  it("wraps from the first surface to the last going up", () => {
    expect(nextSurfaceIndex(0, 3, "ArrowUp")).toBe(2);
  });

  it("starts at the first surface going down when none is focused", () => {
    expect(nextSurfaceIndex(-1, 3, "ArrowDown")).toBe(0);
  });

  it("starts at the last surface going up when none is focused", () => {
    expect(nextSurfaceIndex(-1, 3, "ArrowUp")).toBe(2);
  });

  it("jumps to the first and last surface with Home and End", () => {
    expect(nextSurfaceIndex(1, 3, "Home")).toBe(0);
    expect(nextSurfaceIndex(0, 3, "End")).toBe(2);
  });

  it("ignores the other keys", () => {
    expect(nextSurfaceIndex(1, 3, "Enter")).toBeNull();
    expect(nextSurfaceIndex(1, 3, "Tab")).toBeNull();
  });

  it("has nothing to move to in an empty list", () => {
    expect(nextSurfaceIndex(-1, 0, "ArrowDown")).toBeNull();
  });
});
