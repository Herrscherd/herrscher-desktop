import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lightContrast } from "./fixture/contrast";
import { declarationsOf, propertiesOf } from "./fixture/themeCss";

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

  it("keeps the neutral skill tint in every theme", () => {
    expect(root["skill-neutral"]).toBe("#d4d4d4");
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

describe("the contrast of the light theme", () => {
  const readable = 4.5;
  const surfaces = ["card", "bg", "sb", "sunk", "source-bg", "rail", "side", "bubble"];

  it("measures black on white as the reference pair", () => {
    expect(lightContrast("fg-hover", ["card"])).toBeCloseTo(21);
  });

  it.each(surfaces)("keeps quiet text readable on %s, hovered or active", (surface) => {
    for (const text of ["mu", "di"]) {
      for (const layers of [[surface], [surface, "hover"], [surface, "active"]]) {
        expect(lightContrast(text, layers)).toBeGreaterThanOrEqual(readable);
      }
    }
  });

  it.each(["ok", "warn", "err", "info", "agent"])("keeps the %s pill readable", (tone) => {
    for (const surface of surfaces) {
      expect(lightContrast(`${tone}-soft`, [surface, `${tone}-tint`])).toBeGreaterThanOrEqual(
        readable,
      );
    }
  });

  it.each(["diff-add-gutter", "removed-gutter-tint"])(
    "keeps line numbers readable on %s",
    (tint) => {
      for (const surface of ["card", "bg", "source-bg"]) {
        expect(lightContrast("diff-gutter", [surface, tint])).toBeGreaterThanOrEqual(readable);
      }
    },
  );
});
