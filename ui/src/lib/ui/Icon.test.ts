import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./Icon.svelte", import.meta.url), "utf8");

describe("infobulle de l'icône", () => {
  it("accepte un titre et le pose sur les deux variantes du span", () => {
    expect(source).toContain("title?: string | undefined;");
    expect(source.match(/ \{title\}/g)).toHaveLength(2);
  });
});
