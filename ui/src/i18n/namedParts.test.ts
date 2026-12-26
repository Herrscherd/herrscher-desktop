import { describe, expect, it } from "vitest";
import { namedParts } from "./namedParts";

describe("noms mis en valeur dans une phrase traduite", () => {
  it("isole chaque nom et garde le reste de la phrase", () => {
    const parts = namedParts(
      ["Companion", "Neublox"],
      "fr",
      (names) => `Relit les PR ${names} avant ton accord.`,
      (_, name) => `de ${name}`,
    );
    expect(parts.map((part) => part.text).join("")).toBe(
      "Relit les PR de Companion et de Neublox avant ton accord.",
    );
    expect(parts.filter((part) => part.named).map((part) => part.text)).toEqual([
      "Companion",
      "Neublox",
    ]);
  });
});
