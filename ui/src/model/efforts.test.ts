import { describe, expect, it } from "vitest";
import en from "../i18n/en.json";
import fr from "../i18n/fr.json";
import { effortLabelKey, knownEfforts } from "./efforts";

const levels = ["low", "medium", "high", "max"];

describe("effort levels", () => {
  it("gives every level a label in both catalogs", () => {
    expect(knownEfforts(levels)).toEqual(levels);
    for (const level of knownEfforts(levels)) {
      const key = effortLabelKey(level);
      expect(Object.keys(en)).toContain(key);
      expect(Object.keys(fr)).toContain(key);
    }
  });

  it("offers only the levels it can label", () => {
    expect(knownEfforts(["low", "turbo", "max", "constructor"])).toEqual(["low", "max"]);
  });
});
