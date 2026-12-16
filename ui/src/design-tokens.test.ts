import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = new URL(".", import.meta.url).pathname;
const libraryRoot = join(sourceRoot, "lib", "ui");
const tokenSheet = "theme.css";

function filesUnder(directory: string, accept: (name: string) => boolean): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return filesUnder(path, accept);
    return accept(entry) ? [path] : [];
  });
}

const styledFiles = filesUnder(
  sourceRoot,
  (name) => /\.(svelte|css)$/.test(name) && name !== tokenSheet,
);
const libraryScripts = filesUnder(
  libraryRoot,
  (name) => name.endsWith(".ts") && !name.endsWith(".test.ts"),
);
const guardedFiles = [...styledFiles, ...libraryScripts];

const colourLiteral = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch)\(/gi;
const cssColourKeywords = [
  "aliceblue",
  "antiquewhite",
  "aqua",
  "aquamarine",
  "azure",
  "beige",
  "bisque",
  "black",
  "blanchedalmond",
  "blue",
  "blueviolet",
  "brown",
  "burlywood",
  "cadetblue",
  "chartreuse",
  "chocolate",
  "coral",
  "cornflowerblue",
  "cornsilk",
  "crimson",
  "cyan",
  "darkblue",
  "darkcyan",
  "darkgoldenrod",
  "darkgray",
  "darkgreen",
  "darkgrey",
  "darkkhaki",
  "darkmagenta",
  "darkolivegreen",
  "darkorange",
  "darkorchid",
  "darkred",
  "darksalmon",
  "darkseagreen",
  "darkslateblue",
  "darkslategray",
  "darkslategrey",
  "darkturquoise",
  "darkviolet",
  "deeppink",
  "deepskyblue",
  "dimgray",
  "dimgrey",
  "dodgerblue",
  "firebrick",
  "floralwhite",
  "forestgreen",
  "fuchsia",
  "gainsboro",
  "ghostwhite",
  "gold",
  "goldenrod",
  "gray",
  "green",
  "greenyellow",
  "grey",
  "honeydew",
  "hotpink",
  "indianred",
  "indigo",
  "ivory",
  "khaki",
  "lavender",
  "lavenderblush",
  "lawngreen",
  "lemonchiffon",
  "lightblue",
  "lightcoral",
  "lightcyan",
  "lightgoldenrodyellow",
  "lightgray",
  "lightgreen",
  "lightgrey",
  "lightpink",
  "lightsalmon",
  "lightseagreen",
  "lightskyblue",
  "lightslategray",
  "lightslategrey",
  "lightsteelblue",
  "lightyellow",
  "lime",
  "limegreen",
  "linen",
  "magenta",
  "maroon",
  "mediumaquamarine",
  "mediumblue",
  "mediumorchid",
  "mediumpurple",
  "mediumseagreen",
  "mediumslateblue",
  "mediumspringgreen",
  "mediumturquoise",
  "mediumvioletred",
  "midnightblue",
  "mintcream",
  "mistyrose",
  "moccasin",
  "navajowhite",
  "navy",
  "oldlace",
  "olive",
  "olivedrab",
  "orange",
  "orangered",
  "orchid",
  "palegoldenrod",
  "palegreen",
  "paleturquoise",
  "palevioletred",
  "papayawhip",
  "peachpuff",
  "peru",
  "pink",
  "plum",
  "powderblue",
  "purple",
  "rebeccapurple",
  "red",
  "rosybrown",
  "royalblue",
  "saddlebrown",
  "salmon",
  "sandybrown",
  "seagreen",
  "seashell",
  "sienna",
  "silver",
  "skyblue",
  "slateblue",
  "slategray",
  "slategrey",
  "snow",
  "springgreen",
  "steelblue",
  "tan",
  "teal",
  "thistle",
  "tomato",
  "turquoise",
  "violet",
  "wheat",
  "white",
  "whitesmoke",
  "yellow",
  "yellowgreen",
];
const namedColour = new RegExp(
  String.raw`(?<![\w.$'"-])(?:${cssColourKeywords.join("|")})(?![\w.:=$-])`,
  "gi",
);
const declarationValue = /(?<![\w-])-{0,2}[a-z][a-z-]*\s*:\s*([^;{}]*)/g;
const styleDirective = /(?<![\w-])style:[\w-]+\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'{}>]+))/g;
const sizedDeclaration =
  /(^|[\s;{"'`])((?:font-size|font|(?:padding|margin)(?:-[a-z]+)*|gap|row-gap|column-gap))(\s*:\s*)([^;{}"'\n]*)/gm;
const pixelLength = /(?<![\w.-])-?\d*\.?\d+px\b/;

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

function colourOffenders(path: string, text: string): string[] {
  return [...text.matchAll(colourLiteral)].map(
    (match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0]}`,
  );
}

function namedColourOffenders(path: string, text: string): string[] {
  const declarationOffenders = [...text.matchAll(declarationValue)].flatMap((declaration) => {
    const value = declaration[1] ?? "";
    const valueStart = (declaration.index ?? 0) + declaration[0].length - value.length;
    return [...value.matchAll(namedColour)].map(
      (match) =>
        `${relative(sourceRoot, path)}:${lineOf(text, valueStart + (match.index ?? 0))} ${match[0]}`,
    );
  });
  const directiveOffenders = [...text.matchAll(styleDirective)].flatMap((directive) => {
    const value = directive[1] ?? directive[2] ?? directive[3] ?? "";
    return [...value.matchAll(namedColour)].map(
      (match) => `${relative(sourceRoot, path)}:${lineOf(text, directive.index ?? 0)} ${match[0]}`,
    );
  });
  return [...declarationOffenders, ...directiveOffenders];
}

function sizeOffenders(path: string, text: string): string[] {
  return [...text.matchAll(sizedDeclaration)]
    .filter(([, , , , value = ""]) => pixelLength.test(value))
    .map(
      (match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0].trim()}`,
    );
}

function offendersIn(
  check: (path: string, text: string) => string[],
  files: readonly string[],
): string[] {
  return files.flatMap((path) => check(path, readFileSync(path, "utf8")));
}

describe("tokens de design dans les composants", () => {
  it("n'écrit aucune couleur littérale hors de la feuille de tokens", () => {
    expect(offendersIn(colourOffenders, guardedFiles)).toEqual([]);
  });

  it("n'écrit aucune couleur nommée en valeur CSS hors de la feuille de tokens", () => {
    expect(offendersIn(namedColourOffenders, guardedFiles)).toEqual([]);
  });

  it("n'écrit aucune taille de police, marge, padding ou gap en px hors de la feuille de tokens", () => {
    expect(offendersIn(sizeOffenders, guardedFiles)).toEqual([]);
  });

  it("signale une couleur nommée posée en valeur, dans un style ou une feuille", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, '<span style="color: white"></span>')).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
    expect(namedColourOffenders(chip, ".chip {\n  color: white;\n}")).toEqual([
      "lib/ui/Chip.svelte:2 white",
    ]);
  });

  it("ne signale pas un nom de couleur qui sert de classe, de variable ou de clé", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      namedColourOffenders(
        chip,
        '<span class="red-dot" class:white={on} style="--tone: var(--ok)"></span>',
      ),
    ).toEqual([]);
  });

  it("signale une couleur nommée sur la ligne suivante d'une valeur multiligne", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      namedColourOffenders(
        chip,
        ".chip {\n  background: linear-gradient(\n    to right,\n    white\n  );\n}",
      ),
    ).toEqual(["lib/ui/Chip.svelte:4 white"]);
  });

  it("signale une couleur nommée donnée par la directive style:", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, '<span style:color="white"></span>')).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
  });

  it("signale les couleurs fonctionnelles écrites en majuscules", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      colourOffenders(
        chip,
        '<span style="color: RGB(1, 2, 3)"></span>\n<i style="color: HSL(1 2% 3%)"></i>',
      ),
    ).toEqual(["lib/ui/Chip.svelte:1 RGB(", "lib/ui/Chip.svelte:2 HSL("]);
  });
});
