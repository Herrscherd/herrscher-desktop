import { describe, expect, it } from "vitest";
import { parseCatalogs, translatePlugin } from "./plugin";

const catalogs =
  parseCatalogs(
    JSON.stringify([
      {
        kind: "fixture",
        language: "fr",
        messages: {
          "items.count": { one: "{{.Count}} élément", other: "{{.Count}} éléments" },
          greeting: { other: "Bonjour {{.Name}}" },
          inherited: { other: "{{.constructor}} et {{.toString}} avec {{.Name}}" },
          plain: { other: "Simple" },
        },
      },
    ]),
  ) ?? [];

describe("parseCatalogs", () => {
  it("refuses a reply that is not a list", () => {
    expect(parseCatalogs("{}")).toBeNull();
  });

  it("drops a message without an other form", () => {
    const parsed = parseCatalogs(
      JSON.stringify([{ kind: "fixture", messages: { broken: { one: "x" }, ok: { other: "y" } } }]),
    );
    expect(Object.keys(parsed?.[0]?.messages ?? {})).toEqual(["ok"]);
  });

  it("discards a catalog holding a message of the wrong type and keeps the other catalogs", () => {
    const parsed = parseCatalogs(
      JSON.stringify([
        { kind: "broken", messages: { wrong: { other: 3 } } },
        { kind: "fine", messages: { ok: { other: "y" } } },
      ]),
    );
    expect(parsed?.map((catalog) => catalog.kind)).toEqual(["fine"]);
  });
});

describe("translatePlugin", () => {
  it("chooses the plural form the count selects in French", () => {
    expect(translatePlugin(catalogs, "fr", "fixture", "items.count", { Count: 1 })).toBe(
      "1 élément",
    );
    expect(translatePlugin(catalogs, "fr", "fixture", "items.count", { Count: 0 })).toBe(
      "0 élément",
    );
    expect(translatePlugin(catalogs, "fr", "fixture", "items.count", { Count: 3 })).toBe(
      "3 éléments",
    );
  });

  it("chooses the English plural form, where zero is other", () => {
    expect(translatePlugin(catalogs, "en", "fixture", "items.count", { Count: 0 })).toBe(
      "0 éléments",
    );
  });

  it("falls back to the other form when the selected form is absent", () => {
    expect(translatePlugin(catalogs, "fr", "fixture", "greeting", { Name: "Ada", Count: 1 })).toBe(
      "Bonjour Ada",
    );
  });

  it("substitutes named parameters and keeps a placeholder with no value", () => {
    expect(translatePlugin(catalogs, "fr", "fixture", "greeting", { Name: "Ada" })).toBe(
      "Bonjour Ada",
    );
    expect(translatePlugin(catalogs, "fr", "fixture", "greeting")).toBe("Bonjour {{.Name}}");
  });

  it("returns the key itself when no catalog holds it", () => {
    expect(translatePlugin(catalogs, "fr", "fixture", "missing")).toBe("missing");
    expect(translatePlugin(catalogs, "fr", "other", "plain")).toBe("plain");
  });

  it("uses the other form when no count is given", () => {
    expect(translatePlugin(catalogs, "fr", "fixture", "items.count")).toBe("{{.Count}} éléments");
  });
});

describe("placeholders", () => {
  it("leaves a placeholder naming an inherited property of the object as it is", () => {
    expect(translatePlugin(catalogs, "fr", "fixture", "inherited", { Name: "Ana" })).toBe(
      "{{.constructor}} et {{.toString}} avec Ana",
    );
  });
});
