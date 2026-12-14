import { describe, expect, it } from "vitest";
import { isThemeChoice, themeAttribute } from "./theme";

describe("isThemeChoice", () => {
  it("accepts the three known choices", () => {
    expect(["system", "light", "dark"].every(isThemeChoice)).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isThemeChoice("neon")).toBe(false);
    expect(isThemeChoice(undefined)).toBe(false);
  });
});

describe("themeAttribute", () => {
  it("sets no attribute for the system choice, so the stylesheet follows the system", () => {
    expect(themeAttribute("system")).toBeNull();
  });

  it("forces the chosen palette otherwise", () => {
    expect(themeAttribute("light")).toBe("light");
    expect(themeAttribute("dark")).toBe("dark");
  });
});
