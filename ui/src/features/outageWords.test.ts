import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { lostTimeText, ordinalSuffix } from "./outageWords";

describe("ordinalSuffix", () => {
  it.each([
    ["fr", 1, "er"],
    ["fr", 2, "e"],
    ["en", 1, "st"],
    ["en", 2, "nd"],
    ["en", 3, "rd"],
    ["en", 11, "th"],
  ] as const)("writes the %s ordinal of %i", (language, count, suffix) => {
    expect(ordinalSuffix(count, language, translator(language))).toBe(suffix);
  });
});

describe("lostTimeText", () => {
  const t = translator("fr");

  it.each([
    [1000, "1 s perdue"],
    [8000, "8 s perdues"],
    [72000, "1 min 12 perdues"],
  ])("says how long %i ms is", (lostMs, text) => {
    expect(lostTimeText(lostMs, t)).toBe(text);
  });

  it.each([null, 400])("says nothing for %s", (lostMs) => {
    expect(lostTimeText(lostMs, t)).toBeNull();
  });
});
