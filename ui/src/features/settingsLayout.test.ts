import { describe, expect, it } from "vitest";
import { settingsLayoutFor, stacksSettingsNav } from "./settingsLayout";

const standard = { padding: "var(--space-28) var(--space-40) 0", width: 840 };

describe("settingsLayoutFor", () => {
  it.each(["appearance", "health", "apps", "hosts", "privacy", "surfaces"])(
    "gives the standard page layout to %s",
    (section) => {
      expect(settingsLayoutFor(section)).toEqual(standard);
    },
  );

  it("gives a section it does not know the standard layout, never a stale or inherited one", () => {
    expect(settingsLayoutFor("a-new-section")).toEqual(standard);
    expect(settingsLayoutFor("constructor")).toEqual(standard);
    expect(settingsLayoutFor("__proto__")).toEqual(standard);
  });

  it("gives providers a bare full-width frame, its page sets the centred column itself", () => {
    expect(settingsLayoutFor("providers")).toEqual({ padding: "0", width: "full" });
  });

  it("keeps skills and mcp full width", () => {
    expect(settingsLayoutFor("skills")).toEqual({
      padding: "var(--space-28) var(--space-32) 0",
      width: "full",
    });
    expect(settingsLayoutFor("mcp")).toEqual({
      padding: "var(--space-28) var(--space-32) 0",
      width: "full",
    });
  });
});

describe("stacksSettingsNav", () => {
  it("stacks the settings nav below the settings width, and keeps the side nav at and above it", () => {
    expect(stacksSettingsNav(360)).toBe(true);
    expect(stacksSettingsNav(720)).toBe(true);
    expect(stacksSettingsNav(899)).toBe(true);
    expect(stacksSettingsNav(900)).toBe(false);
    expect(stacksSettingsNav(1440)).toBe(false);
  });

  it("gives stacked pages a 16px side gutter and a 20px top, and leaves bare pages unpadded", () => {
    expect(settingsLayoutFor("appearance", true)).toEqual({
      padding: "var(--space-20) var(--space-16) 0",
      width: 840,
    });
    expect(settingsLayoutFor("skills", true)).toEqual({
      padding: "var(--space-20) var(--space-16) 0",
      width: "full",
    });
    expect(settingsLayoutFor("providers", true)).toEqual({ padding: "0", width: "full" });
    expect(settingsLayoutFor("appearance", false)).toEqual(standard);
  });
});
