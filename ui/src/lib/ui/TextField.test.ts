import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./TextField.svelte", import.meta.url), "utf8");

describe("fond des champs texte", () => {
  it("garde un repli sur --field-fill derrière --field-tint, dans les deux variantes", () => {
    expect(source.match(/background: var\(--field-tint, var\(--field-fill\)\);/g)).toHaveLength(2);
  });

  it("n'écrit plus --field-tint seul, sans repli", () => {
    expect(source).not.toContain("background: var(--field-tint);");
  });
});
