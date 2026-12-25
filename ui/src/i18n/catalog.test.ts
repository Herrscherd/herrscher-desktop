import { describe, expect, it } from "vitest";
import { detectLanguage, joinedClauses, translator } from ".";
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

  it("write every apostrophe curly", () => {
    const straight = [...Object.values(fr), ...Object.values(en)].filter((message) =>
      message.includes("'"),
    );
    expect(straight).toEqual([]);
  });

  it("put a space before every double punctuation mark in French", () => {
    const glued = Object.values(fr).filter((message) => /[^\s"][:;?!](\s|$)/.test(message));
    expect(glued).toEqual([]);
  });

  it("translate a key in the chosen language", () => {
    expect(translator("en")("daemon.retry")).toBe("Retry");
    expect(translator("fr")("daemon.retry")).toBe("Réessayer");
  });

  it("fill the placeholders of a message", () => {
    expect(translator("fr")("daemon.lostFor", { elapsed: "38 s" })).toBe(
      "Daemon injoignable depuis 38 s.",
    );
  });

  it("use the same placeholders in every language", () => {
    const placeholders = (message: string) => [...message.matchAll(/\{\w+\}/g)].map(String).sort();
    for (const key of Object.keys(fr) as (keyof typeof fr)[]) {
      expect(placeholders(en[key])).toEqual(placeholders(fr[key]));
    }
  });
});

describe("joinedClauses", () => {
  it("joins the filled clauses in their order", () => {
    const t = translator("fr");
    expect(joinedClauses(["2 tâches", "", "aucune session", "libre"], t)).toBe(
      "2 tâches, aucune session, libre",
    );
    expect(joinedClauses(["", ""], t)).toBe("");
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
