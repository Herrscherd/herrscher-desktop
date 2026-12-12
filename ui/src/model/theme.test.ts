import { describe, expect, it } from "vitest";
import { parseThemeChoice, themeAttribute } from "./theme";

describe("parseThemeChoice", () => {
  it("keeps a known choice", () => {
    expect(parseThemeChoice("light")).toBe("light");
    expect(parseThemeChoice("dark")).toBe("dark");
  });

  it("falls back to the system choice for anything else", () => {
    expect(parseThemeChoice("neon")).toBe("system");
    expect(parseThemeChoice(undefined)).toBe("system");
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
