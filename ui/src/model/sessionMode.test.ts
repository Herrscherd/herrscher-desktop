import { describe, expect, it } from "vitest";
import { offeredModes, sessionModeOf } from "./sessionMode";

describe("sessionModeOf", () => {
  it.each(["ask", "accept-edits", "bypass", "strict"])("reads the mode %s", (word) => {
    expect(sessionModeOf(`${word}\n`)).toBe(word);
  });

  it("knows no mode behind another word", () => {
    expect(sessionModeOf("session inconnue")).toBeNull();
  });
});

describe("offeredModes", () => {
  it("offers what a new session offers", () => {
    expect(offeredModes("ask")).toEqual(["ask", "accept-edits", "plan", "auto", "bypass"]);
  });

  it("keeps the current mode in the list when only the settings can choose it", () => {
    expect(offeredModes("strict")).toEqual([
      "ask",
      "accept-edits",
      "plan",
      "auto",
      "bypass",
      "strict",
    ]);
  });
});
