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
const styleBlock = /<style\b[^>]*>([\s\S]*?)<\/style>/g;
const styleAttribute = /(?<![\w-])style\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\})/g;
const styleDirective =
  /(?<![\w-])style:[\w-]+\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\}|([^\s"'{}>]+))/g;
const stringLiteral = /(["'`])([^"'`]*)\1/g;
const braceExpression = /\{[^{}]*\}/g;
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

type StyleSpan = { start: number; source: string; declarations: boolean };

function valueSpan(
  match: RegExpMatchArray,
  source: string,
  closingLength: number,
  declarations: boolean,
): StyleSpan {
  const end = (match.index ?? 0) + match[0].length - closingLength;
  return { start: end - source.length, source, declarations };
}

function literalStringContents(expression: string): string {
  return [...expression.matchAll(stringLiteral)].reduce(
    (masked, match) => {
      const start = (match.index ?? 0) + 1;
      const content = match[2] ?? "";
      return masked.slice(0, start) + content + masked.slice(start + content.length);
    },
    expression.replace(/[\s\S]/g, " "),
  );
}

function maskExpressions(value: string): string {
  return value.replace(braceExpression, literalStringContents);
}

function attributeSpan(match: RegExpMatchArray): StyleSpan {
  const expression = match[3];
  if (expression !== undefined) {
    return valueSpan(match, literalStringContents(expression), 1, true);
  }
  return valueSpan(match, maskExpressions(match[1] ?? match[2] ?? ""), 1, true);
}

function directiveSpan(match: RegExpMatchArray): StyleSpan {
  const [, doubleQuoted, singleQuoted, expression, bare] = match;
  if (expression !== undefined) {
    return valueSpan(match, literalStringContents(expression), 1, false);
  }
  if (bare !== undefined) return valueSpan(match, bare, 0, false);
  return valueSpan(match, maskExpressions(doubleQuoted ?? singleQuoted ?? ""), 1, false);
}

function styleSpans(path: string, text: string): StyleSpan[] {
  if (path.endsWith(".css")) return [{ start: 0, source: text, declarations: true }];
  if (!path.endsWith(".svelte")) return [];
  return [
    ...[...text.matchAll(styleBlock)].map((match) =>
      valueSpan(match, match[1] ?? "", "</style>".length, true),
    ),
    ...[...text.matchAll(styleAttribute)].map(attributeSpan),
    ...[...text.matchAll(styleDirective)].map(directiveSpan),
  ];
}

function declarationValues(css: string): { index: number; value: string }[] {
  return [...css.matchAll(declarationValue)].map((declaration) => {
    const value = declaration[1] ?? "";
    return { index: (declaration.index ?? 0) + declaration[0].length - value.length, value };
  });
}

function namedColourOffenders(path: string, text: string): string[] {
  return styleSpans(path, text).flatMap(({ start, source, declarations }) => {
    const values = declarations ? declarationValues(source) : [{ index: 0, value: source }];
    return values.flatMap(({ index, value }) =>
      [...value.matchAll(namedColour)].map(
        (match) =>
          `${relative(sourceRoot, path)}:${lineOf(text, start + index + (match.index ?? 0))} ${match[0]}`,
      ),
    );
  });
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
    const chipStyle = join(libraryRoot, "Chip.css");
    expect(namedColourOffenders(chipStyle, ".chip {\n  color: white;\n}")).toEqual([
      "lib/ui/Chip.css:2 white",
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
    const chipStyle = join(libraryRoot, "Chip.css");
    expect(
      namedColourOffenders(
        chipStyle,
        ".chip {\n  background: linear-gradient(\n    to right,\n    white\n  );\n}",
      ),
    ).toEqual(["lib/ui/Chip.css:4 white"]);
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

  it("ne signale pas un mot suivi de deux-points et d'une couleur dans le texte d'un .ts", () => {
    const status = join(libraryRoot, "status.ts");
    expect(namedColourOffenders(status, "const label = 'status: red';")).toEqual([]);
    expect(namedColourOffenders(status, "const label = 'Status: red';")).toEqual([]);
  });

  it("ne signale pas le texte qui suit l'attribut style=", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, '<span style="--tone: var(--ok)">label: red</span>')).toEqual(
      [],
    );
  });

  it("signale la couleur nommée de style= sans lire le texte qui suit", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, '<span style="color: white">label: red</span>')).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
  });

  it("signale une couleur nommée dans le bloc <style> d'un composant", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      namedColourOffenders(chip, "<style>\n  .chip {\n    color: white;\n  }\n</style>"),
    ).toEqual(["lib/ui/Chip.svelte:3 white"]);
  });

  it("signale une couleur nommée nue dans la directive style: une seule fois", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, "<span style:color=white></span>")).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
  });

  it("signale une couleur nommée sur la ligne suivante d'un border multiligne", () => {
    const chipStyle = join(libraryRoot, "Chip.css");
    expect(namedColourOffenders(chipStyle, ".chip {\n  border: 1px solid\n    white;\n}")).toEqual([
      "lib/ui/Chip.css:3 white",
    ]);
  });

  it("signale une couleur nommée littérale dans une expression de style=", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      namedColourOffenders(chip, `<span style="color: {on ? 'white' : tone}"></span>`),
    ).toEqual(["lib/ui/Chip.svelte:1 white"]);
    expect(namedColourOffenders(chip, `<span style={"color: white"}></span>`)).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
  });

  it("signale une couleur nommée littérale dans une expression de style:", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, `<span style:color={on ? 'white' : tone}></span>`)).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
  });

  it("signale une taille littérale écrite dans une chaîne de style= en expression", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(sizeOffenders(chip, `<span style={"padding: 12px"}></span>`)).toEqual([
      'lib/ui/Chip.svelte:1 "padding: 12px',
    ]);
  });

  it("ne signale pas une référence à un token ni une valeur calculée dans une expression", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      namedColourOffenders(
        chip,
        `<span style="color: {on ? 'var(--ok)' : 'var(--tx)'}" style:background={tone} style={tone}></span>`,
      ),
    ).toEqual([]);
    expect(sizeOffenders(chip, `<span style="padding: {n}px"></span>`)).toEqual([]);
  });
});
