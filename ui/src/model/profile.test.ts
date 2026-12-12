import { describe, expect, it } from "vitest";
import {
  defaultProfile,
  readProfile,
  serializeProfile,
  withHidden,
  withIcon,
  withTheme,
} from "./profile";

describe("readProfile", () => {
  it("gives the default profile, writable, when the daemon holds none", () => {
    expect(readProfile("")).toEqual({ profile: defaultProfile, writable: true });
  });

  it("reads a version 1 profile", () => {
    const text = JSON.stringify({
      version: 1,
      theme: "light",
      rail: { order: ["a"], hidden: ["b"], icons: { a: "bot" } },
    });
    expect(readProfile(text)).toEqual({
      profile: { theme: "light", rail: { order: ["a"], hidden: ["b"], icons: { a: "bot" } } },
      writable: true,
    });
  });

  it("gives the default profile and refuses to write over an unknown version", () => {
    const text = JSON.stringify({ version: 2, theme: "light" });
    expect(readProfile(text)).toEqual({ profile: defaultProfile, writable: false });
  });

  it("gives the default profile and refuses to write over an unreadable one", () => {
    expect(readProfile("{not json")).toEqual({ profile: defaultProfile, writable: false });
    expect(readProfile("[1,2]")).toEqual({ profile: defaultProfile, writable: false });
  });

  it.each([
    ["a theme outside the list", { theme: "neon", rail: { order: [], hidden: [], icons: {} } }],
    ["a missing rail", { theme: "dark" }],
    ["a rail that is not an object", { theme: "dark", rail: "native.fleet" }],
    [
      "an order that is not a list",
      { theme: "dark", rail: { order: "native.fleet", hidden: [], icons: {} } },
    ],
    [
      "a hidden list holding a value that is not a string",
      { theme: "dark", rail: { order: [], hidden: ["native.fleet", 7], icons: {} } },
    ],
    [
      "an icon that is not a string",
      { theme: "dark", rail: { order: [], hidden: [], icons: { "native.bot": 1 } } },
    ],
  ])("gives the default profile, read only, when a version 1 profile holds %s", (_, body) => {
    expect(readProfile(JSON.stringify({ version: 1, ...body }))).toEqual({
      profile: defaultProfile,
      writable: false,
    });
  });
});

describe("serializeProfile", () => {
  it("writes the version so the next read accepts it", () => {
    const profile = withHidden(withTheme(defaultProfile, "dark"), "native.fleet", true);
    expect(readProfile(serializeProfile(profile))).toEqual({ profile, writable: true });
  });
});

describe("profile updates", () => {
  it("hides an entry once and shows it again", () => {
    const hidden = withHidden(defaultProfile, "native.fleet", true);
    expect(withHidden(hidden, "native.fleet", true).rail.hidden).toEqual(["native.fleet"]);
    expect(withHidden(hidden, "native.fleet", false).rail.hidden).toEqual([]);
  });

  it("replaces the icon of one entry and removes it on null", () => {
    const replaced = withIcon(defaultProfile, "native.bot", "shield");
    expect(replaced.rail.icons).toEqual({ "native.bot": "shield" });
    expect(withIcon(replaced, "native.bot", null).rail.icons).toEqual({});
  });
});
