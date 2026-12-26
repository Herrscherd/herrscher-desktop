import { describe, expect, it } from "vitest";
import { resolveVars } from "../fixture/themeCss";
import { settingsLayoutFor, stacksSettingsNav } from "./settingsLayout";

const standardSections = [
  "appearance",
  "diagnostic",
  "components",
  "hosts",
  "privacy",
  "surfaces",
  "providers",
];

describe("settingsLayoutFor", () => {
  it.each(standardSections)("gives %s the centred 840px column", (section) => {
    expect(settingsLayoutFor(section).width).toBe(840);
  });

  it("pads the centred page 28px 40px on the wide screen", () => {
    expect(resolveVars(settingsLayoutFor("appearance").padding)).toBe("28px 40px");
  });

  it("gives a section it does not know the centred column, never a stale or inherited one", () => {
    expect(settingsLayoutFor("a-new-section").width).toBe(840);
    expect(settingsLayoutFor("constructor").width).toBe(840);
    expect(settingsLayoutFor("__proto__").width).toBe(840);
  });

  it.each(["skills", "mcp"])(
    "lets %s fill the page, its list sits beside its detail",
    (section) => {
      const layout = settingsLayoutFor(section);
      expect(layout.width).toBe("full");
      expect(resolveVars(layout.padding)).toBe("28px 32px");
    },
  );
});

describe("stacksSettingsNav", () => {
  it("stacks the settings nav below the settings width, and keeps the side nav at and above it", () => {
    expect(stacksSettingsNav(360)).toBe(true);
    expect(stacksSettingsNav(720)).toBe(true);
    expect(stacksSettingsNav(899)).toBe(true);
    expect(stacksSettingsNav(900)).toBe(false);
    expect(stacksSettingsNav(1440)).toBe(false);
  });

  it("narrows the gutter to 16px on each side on stacked screens, shared by full-width pages", () => {
    const stacked = settingsLayoutFor("appearance", true);
    expect(resolveVars(stacked.padding)).toBe("20px 16px");
    expect(stacked.width).toBe(840);
    expect(settingsLayoutFor("skills", true).padding).toBe(stacked.padding);
  });

  it("uses the wide layout unless the screen is narrow", () => {
    expect(settingsLayoutFor("appearance")).toEqual(settingsLayoutFor("appearance", false));
  });
});
