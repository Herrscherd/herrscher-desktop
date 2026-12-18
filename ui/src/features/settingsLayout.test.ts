import { describe, expect, it } from "vitest";
import { resolveVars } from "../fixture/themeCss";
import { settingsLayoutFor, stacksSettingsNav } from "./settingsLayout";

const standardSections = ["appearance", "health", "apps", "hosts", "privacy", "surfaces"];

describe("settingsLayoutFor", () => {
  it.each(standardSections)("gives %s the centred 840px column", (section) => {
    expect(settingsLayoutFor(section).width).toBe(840);
  });

  it("pads the centred page 28px 40px 0 on the wide screen", () => {
    expect(resolveVars(settingsLayoutFor("appearance").padding)).toBe("28px 40px 0");
  });

  it("gives a section it does not know the centred column, never a stale or inherited one", () => {
    expect(settingsLayoutFor("a-new-section").width).toBe(840);
    expect(settingsLayoutFor("constructor").width).toBe(840);
    expect(settingsLayoutFor("__proto__").width).toBe(840);
  });

  it("gives providers a bare full-width frame, its page sets the centred column itself", () => {
    expect(settingsLayoutFor("providers")).toEqual({ padding: "0", width: "full" });
  });

  it("keeps skills and mcp full width, with a padded frame", () => {
    for (const section of ["skills", "mcp"]) {
      const layout = settingsLayoutFor(section);
      expect(layout.width).toBe("full");
      expect(layout.padding).not.toBe("0");
    }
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

  it("narrows the gutter to 16px on each side on stacked screens, shared by full-width pages, and leaves bare pages unpadded", () => {
    const stacked = settingsLayoutFor("appearance", true);
    expect(resolveVars(stacked.padding)).toBe("20px 16px 0");
    expect(stacked.width).toBe(840);
    expect(settingsLayoutFor("skills", true).padding).toBe(stacked.padding);
    expect(settingsLayoutFor("providers", true)).toEqual({ padding: "0", width: "full" });
  });

  it("uses the wide layout unless the screen is narrow", () => {
    expect(settingsLayoutFor("appearance")).toEqual(settingsLayoutFor("appearance", false));
  });
});
