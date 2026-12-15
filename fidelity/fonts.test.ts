import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fontFacesOf, maquetteFontCss } from "./fonts.ts";

const appCss = readFileSync(new URL("../ui/src/fonts.css", import.meta.url), "utf8");
const origin = "https://fidelity.invalid/fonts/";

describe("faces de police de l'app", () => {
  it("lit chaque @font-face de ui/src/fonts.css, sans en oublier", () => {
    assert.deepEqual(
      fontFacesOf(appCss).map(({ family, pkg, file }) => ({ family, pkg, file })),
      [
        {
          family: "Inter",
          pkg: "@fontsource-variable/inter",
          file: "inter-latin-wght-normal.woff2",
        },
        {
          family: "JetBrains Mono",
          pkg: "@fontsource-variable/jetbrains-mono",
          file: "jetbrains-mono-latin-wght-normal.woff2",
        },
      ],
    );
  });

  it("refuse une @font-face sans fichier de paquet", () => {
    assert.throws(() => fontFacesOf('@font-face { font-family: "X"; src: url("/x.woff2"); }'));
  });

  it("donne à la maquette les mêmes déclarations, seule l'adresse change", () => {
    const css = maquetteFontCss(fontFacesOf(appCss), origin);
    assert.match(css, /@font-face\{\s*font-family: "Inter";/);
    assert.ok(css.includes(`url("${origin}inter-latin-wght-normal.woff2")`));
    assert.ok(css.includes(`url("${origin}jetbrains-mono-latin-wght-normal.woff2")`));
    assert.ok(!css.includes("node_modules"));
    assert.ok(css.includes("font-weight: 100 900;"));
  });
});
