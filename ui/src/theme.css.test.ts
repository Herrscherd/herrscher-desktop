import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
const layoutTokens = [
  "rail-width",
  "font",
  "mono",
  "mono-key",
  "motion",
  "r-xs",
  "r-sm",
  "r-md",
  "r-lg",
  "field-inset",
  "swatch-font",
  "swatch-size",
  "swatch-taken-opacity",
  "engine-label-size",
  "avatar-render-size",
  "avatar-tile-size",
  "avatar-glyph-size",
  "agent-side-height",
];

function declarationsOf(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `bloc ${selector}`).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf("\n}", start));
  const declarations = [...body.matchAll(/^\s*--([\w-]+):\s*(.+);$/gm)].map(
    ([, name = "", value = ""]) => [name, value],
  );
  return Object.fromEntries(declarations);
}

function colourTokensOf(declarations: Record<string, string>): string[] {
  return Object.keys(declarations)
    .filter((name) => !layoutTokens.includes(name))
    .sort();
}

const dark = declarationsOf(":root");
const lightByAttribute = declarationsOf(':root[data-theme="light"]');
const lightBySystem = declarationsOf(':root:not([data-theme="dark"])');

describe("theme tokens", () => {
  it("define every colour token of the dark theme in the light theme, and no other", () => {
    expect(colourTokensOf(lightByAttribute)).toEqual(colourTokensOf(dark));
  });

  it("reprend les deux piles monospace de la maquette (--mono et --mono-key)", () => {
    expect(dark.mono).toBe('"JetBrains Mono", ui-monospace, monospace');
    expect(dark["mono-key"]).toBe('"JetBrains Mono", monospace');
  });

  it("keeps the neutral skill tint in every theme", () => {
    expect(dark["skill-neutral"]).toBe("#d4d4d4");
    expect(lightByAttribute["skill-neutral"]).toBe("#d4d4d4");
    expect(lightBySystem["skill-neutral"]).toBe("#d4d4d4");
  });

  it("give the light theme the same values whether chosen by the profile or by the system", () => {
    expect(lightBySystem).toEqual(lightByAttribute);
  });
});
