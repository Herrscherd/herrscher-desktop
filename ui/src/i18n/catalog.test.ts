import { describe, expect, it } from "vitest";
import { detectLanguage, translator } from ".";
import en from "./en.json";
import fr from "./fr.json";

describe("message catalogs", () => {
  it("define the same keys in every language", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
  });

  it("leave no message empty", () => {
    for (const message of [...Object.values(fr), ...Object.values(en)]) {
      expect(message.trim()).not.toBe("");
    }
  });

  it("translate a key in the chosen language", () => {
    expect(translator("en")("daemon.retry")).toBe("Retry");
    expect(translator("fr")("daemon.retry")).toBe("Réessayer");
  });
});

describe("detectLanguage", () => {
  it("follows an English system", () => {
    expect(detectLanguage(["en-GB", "fr"])).toBe("en");
  });

  it("falls back to French", () => {
    expect(detectLanguage(["de-DE"])).toBe("fr");
    expect(detectLanguage([])).toBe("fr");
  });
});
