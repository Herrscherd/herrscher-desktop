import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastIn, lightContrast } from "./fixture/contrast";
import { declarationsOf, propertiesOf } from "./fixture/themeCss";
import { hues } from "./lib/ui/hue";
import { skillTints } from "./model/skills";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");

const root = declarationsOf(":root");

describe("theme tokens", () => {
  it("porte chaque couleur qui change entre thèmes en light-dark()", () => {
    expect(root.bg).toBe("light-dark(#f7f7f5, #000)");
    expect(root.pri).toBe("light-dark(#3b52d9, #4d65f2)");
  });

  it("garde le fond des champs identique dans les deux thèmes", () => {
    expect(root["field-tint"]).toBe("rgba(255, 255, 255, 0.02)");
  });

  it("ne redéclare en bloc de thème que les ombres, que light-dark() ne sait pas porter", () => {
    expect(declarationsOf(':root[data-theme="light"]')).toEqual({
      shadow: "0 1px 2px rgba(0, 0, 0, 0.06), 0 4px 12px rgba(0, 0, 0, 0.06)",
      "popover-shadow": "0 12px 36px rgba(0, 0, 0, 0.16)",
    });
  });

  it("choisit le schéma de couleurs comme le profil ou le système", () => {
    expect(root["color-scheme"]).toBeUndefined();
    expect(css).toContain("  color-scheme: dark;\n");
    expect(css).toContain(':root:not([data-theme="dark"]) {\n    color-scheme: light;');
    expect(css).toContain(':root[data-theme="light"] {\n  color-scheme: light;');
    expect(css).toContain(':root[data-theme="dark"] {\n  color-scheme: dark;');
  });

  it("reprend les deux piles monospace de la maquette (--mono et --mono-key)", () => {
    expect(root.mono).toBe('"JetBrains Mono", ui-monospace, monospace');
    expect(root["mono-key"]).toBe('"JetBrains Mono", monospace');
  });

  it("reprend les tailles de police et les espacements des maquettes", () => {
    expect(root["fs-12-5"]).toBe("12.5px");
    expect(root["fs-9-5"]).toBe("9.5px");
    expect(root["space-8"]).toBe("8px");
    expect(root["space-14"]).toBe("14px");
    expect(root["space-28"]).toBe("28px");
    expect(root["space-32"]).toBe("32px");
    expect(root["space-40"]).toBe("40px");
    expect(root["lh-17-4"]).toBe("17.4px");
  });

  it("porte la teinte de l'avatar principal en valeur simple et la partage en une seule classe", () => {
    expect(root["claude-tile"]).toBe("#1f1a17");
    expect(root["claude-edge"]).toBe("rgba(217, 119, 87, 0.35)");
    const avatar = propertiesOf(".avatar-principal");
    expect(avatar.background).toBe("var(--claude-tile)");
    expect(avatar["box-shadow"]).toBe("inset 0 0 0 1px var(--claude-edge)");
  });
});

const readable = 4.5;
const surfaces = ["card", "bg", "sb", "sunk", "source-bg", "rail", "side", "bubble"];
const rowStates = [[], ["hover"], ["active"], ["active-hover"]];

describe("the contrast of the light theme", () => {
  it("measures black on white as the reference pair", () => {
    expect(lightContrast("fg-hover", ["card"])).toBeCloseTo(21);
  });

  it.each(surfaces)("keeps quiet text readable on %s in every row state", (surface) => {
    for (const text of ["mu", "di"]) {
      for (const state of rowStates) {
        expect(lightContrast(text, [surface, ...state])).toBeGreaterThanOrEqual(readable);
      }
    }
  });

  const pills = [
    "ok",
    "warn",
    "err",
    "info",
    "agent",
    "hue-rose",
    "hue-amber",
    "hue-teal",
    "hue-fuchsia",
  ];

  it.each(pills)("keeps the %s pill readable in every row state", (tone) => {
    for (const surface of surfaces) {
      for (const state of rowStates) {
        expect(
          lightContrast(`${tone}-soft`, [surface, ...state, `${tone}-tint`]),
        ).toBeGreaterThanOrEqual(readable);
      }
    }
  });

  it.each([
    "ok",
    "warn",
    "err",
    "ci-failed",
    "info",
    "agent",
    "sage",
    "hue-rose-soft",
    "hue-amber-soft",
    "hue-teal-soft",
    "hue-fuchsia-soft",
  ])("keeps %s text readable in every row state", (tone) => {
    for (const surface of surfaces) {
      for (const state of rowStates) {
        expect(lightContrast(tone, [surface, ...state])).toBeGreaterThanOrEqual(readable);
      }
    }
  });

  it.each([
    ["ok", "ok-tint"],
    ["err", "err-tint"],
    ["diff-add-sign", "diff-add-tint"],
    ["diff-del-sign", "removed-tint"],
    ["diff-hunk-tx", "diff-hunk-tint"],
  ])("keeps %s readable on the diff line it marks", (text, line) => {
    for (const surface of ["card", "bg"]) {
      expect(lightContrast(text, [surface, line])).toBeGreaterThanOrEqual(readable);
    }
  });

  it.each([
    ["diff-add-tint", "diff-add-gutter"],
    ["removed-tint", "removed-gutter-tint"],
  ])("keeps line numbers readable on a line in %s", (line, gutter) => {
    for (const surface of ["card", "bg"]) {
      expect(lightContrast("diff-gutter", [surface, line, gutter])).toBeGreaterThanOrEqual(
        readable,
      );
    }
  });

  it.each(["diff-tx", "code-keyword", "code-string"])(
    "keeps %s code readable on every diff line",
    (text) => {
      for (const surface of ["card", "bg"]) {
        for (const line of [[], ["diff-add-tint"], ["removed-tint"]]) {
          expect(lightContrast(text, [surface, ...line])).toBeGreaterThanOrEqual(readable);
        }
      }
    },
  );

  it("keeps the line numbers of the source editor readable", () => {
    expect(lightContrast("diff-gutter", ["source-bg"])).toBeGreaterThanOrEqual(readable);
  });

  it.each(["fg", "pri"])("keeps a key readable on a button filled with %s", (fill) => {
    expect(lightContrast("kbd-on-fill", [fill, "kbd"])).toBeGreaterThanOrEqual(readable);
  });

  it("draws the edge of a skill tile darker than the tile", () => {
    expect(lightContrast("monogram-edge", ["card"])).toBeGreaterThan(
      lightContrast("strong-fill", ["card"]),
    );
  });
});

describe.each(["light", "dark"] as const)("the initials and marks of the %s theme", (theme) => {
  function worstOnRows(ink: string, tile: string): number {
    return Math.min(
      ...surfaces.flatMap((surface) =>
        rowStates.map((state) => contrastIn(theme, ink, [surface, ...state, tile])),
      ),
    );
  }

  it.each(skillTints)("keeps the initials of a skill tinted %s readable", (tint) => {
    expect(worstOnRows(tint.slice("var(--".length, -1), "strong-fill")).toBeGreaterThanOrEqual(
      readable,
    );
  });

  it.each(["tx", "title"])("keeps an initial in %s readable on a tile", (ink) => {
    expect(worstOnRows(ink, "tile")).toBeGreaterThanOrEqual(readable);
  });

  it.each(hues)("keeps the initial of an agent coloured %s readable", (hue) => {
    expect(contrastIn(theme, "on-fg", [`hue-${hue}`])).toBeGreaterThanOrEqual(readable);
  });

  it.each([
    ["on-fg", "tx"],
    ["on-fg", "title"],
    ["on-fg", "mu"],
    ["on-fg", "bank-agent"],
    ["account-ink", "account-tint-1"],
    ["account-ink", "account-tint-2"],
    ["account-ink", "account-tint-3"],
    ["mu", "avatar"],
    ["title", "avatar"],
  ])("keeps an initial in %s readable on a disc filled with %s", (ink, fill) => {
    expect(contrastIn(theme, ink, [fill])).toBeGreaterThanOrEqual(readable);
  });

  it("keeps the glyph of a followed surface readable on its logo tile", () => {
    expect(contrastIn(theme, "tx", ["logo-well"])).toBeGreaterThanOrEqual(readable);
  });
});
