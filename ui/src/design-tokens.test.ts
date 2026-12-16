import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { declarationsOf } from "./fixture/themeCss";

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
const svelteFiles = styledFiles.filter((path) => path.endsWith(".svelte"));
const scriptFiles = filesUnder(
  sourceRoot,
  (name) => name.endsWith(".ts") && !name.endsWith(".test.ts"),
);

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
const backtick = "`";
const quotedString = String.raw`(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|${backtick}(?:\\.|[^${backtick}\\])*${backtick})`;
const plainOrQuoted = `[^{}'"${backtick}]|${quotedString}`;
const nestedBraces = String.raw`\{(?:${plainOrQuoted})*\}`;
const braceBody = `(?:${plainOrQuoted}|${nestedBraces})*`;
const styleAttribute = new RegExp(
  String.raw`(?<![\w-])style\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(${braceBody})\})`,
  "g",
);
const styleDirective = new RegExp(
  String.raw`(?<![\w-])style:[\w-]+\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(${braceBody})\}|([^\s"'{}>]+))`,
  "g",
);
const braceExpression = new RegExp(String.raw`\{${braceBody}\}`, "g");
const sizedDeclaration =
  /(?<=^|[\s;{"'`])((?:font-size|font|line-height|(?:padding|margin)(?:-[a-z]+)*|gap|row-gap|column-gap))(\s*:\s*)([^;{}"'\n]*)/gm;
const pixelLength = /(?<![\w.-])-?\d*\.?\d+px\b/;
const pixelInLiteral = /(?<![\w.-])-?\d*\.?\d+px\b/g;
const lineHeightProp = new RegExp(
  String.raw`(?<![\w-])lineHeight\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(${braceBody})\})`,
  "g",
);
const sharedAvatarTokens = /var\(--claude-(?:tile|edge)\)/g;
const cssLengthPropNames = new RegExp(
  String.raw`(?<![\w-])\w+Css\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(${braceBody})\})`,
  "g",
);
const fontSizeProp = new RegExp(
  String.raw`(?<![\w-])fontSize\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(${braceBody})\})`,
  "g",
);
const heightProp = new RegExp(
  String.raw`(?<![\w-])(?:height|minHeight)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(${braceBody})\})`,
  "g",
);
const tokenReference = /var\(--((?:space|fs|size)-[\w-]+)\)/g;
const scriptBlock = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
const interpolation = /\$?\{([^{}]*)\}/g;
const pixelConcatenation = /\+\s*(["'])px\1|(["'])px\2\s*\+/;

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
  const visible = Array.from(expression, () => " ");
  revealLiterals(expression, 0, expression.length, visible);
  return visible.join("");
}

function visibleChar(char: string | undefined): string {
  return char === "{" || char === "}" ? " " : (char ?? "");
}

function revealSpan(code: string, from: number, to: number, visible: string[]): void {
  let index = from;
  while (index < to) {
    if (code[index] === "\\") {
      visible[index] = " ";
      if (index + 1 < to) visible[index + 1] = escapedVisibleChar(code[index + 1]);
      index += 2;
    } else {
      visible[index] = visibleChar(code[index]);
      index += 1;
    }
  }
}

function escapedVisibleChar(char: string | undefined): string {
  return char === "'" || char === '"' || char === backtick ? " " : visibleChar(char);
}

function revealLiterals(code: string, from: number, to: number, visible: string[]): void {
  let cursor = from;
  while (cursor < to) {
    const char = code[cursor];
    if (char === backtick) {
      cursor = revealTemplate(code, cursor + 1, to, visible);
    } else if (char === "'" || char === '"') {
      const close = closingQuote(code, cursor, to);
      if (close === -1) return;
      revealSpan(code, cursor + 1, close, visible);
      cursor = close + 1;
    } else {
      cursor += 1;
    }
  }
}

function revealTemplate(code: string, from: number, to: number, visible: string[]): number {
  let cursor = from;
  while (cursor < to && code[cursor] !== backtick) {
    if (code[cursor] === "$" && code[cursor + 1] === "{") {
      const close = closingBrace(code, cursor + 1, to);
      revealLiterals(code, cursor + 2, close, visible);
      cursor = close + 1;
    } else {
      const width = code[cursor] === "\\" ? 2 : 1;
      revealSpan(code, cursor, Math.min(cursor + width, to), visible);
      cursor += width;
    }
  }
  return cursor + 1;
}

function closingQuote(code: string, open: number, to: number): number {
  const quote = code[open];
  for (let cursor = open + 1; cursor < to; cursor++) {
    if (code[cursor] === "\\") cursor += 1;
    else if (code[cursor] === quote) return cursor;
  }
  return -1;
}

function closingBrace(code: string, open: number, to: number): number {
  let depth = 0;
  let cursor = open;
  while (cursor < to) {
    const char = code[cursor];
    if (char === "'" || char === '"' || char === backtick) {
      const close = closingQuote(code, cursor, to);
      if (close === -1) return to;
      cursor = close + 1;
    } else {
      if (char === "{") depth += 1;
      if (char === "}") depth -= 1;
      if (depth === 0) return cursor;
      cursor += 1;
    }
  }
  return to;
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
    .filter(([, , , value = ""]) => pixelLength.test(value))
    .map(
      (match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0].trim()}`,
    );
}

function isStringLiteralToken(node: ts.Node): boolean {
  return (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  );
}

function stringPixelOffenders(path: string, text: string): string[] {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const offenders: string[] = [];
  const visit = (node: ts.Node): void => {
    if (isStringLiteralToken(node)) {
      const start = node.getStart(source);
      for (const match of node.getText(source).matchAll(pixelInLiteral)) {
        offenders.push(
          `${relative(sourceRoot, path)}:${lineOf(text, start + (match.index ?? 0))} ${match[0]}`,
        );
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return offenders;
}

function propValue([, doubleQuoted, singleQuoted, expression]: RegExpMatchArray): string {
  return doubleQuoted ?? singleQuoted ?? literalStringContents(expression ?? "");
}

function lineHeightPropOffenders(path: string, text: string): string[] {
  return [...text.matchAll(lineHeightProp)]
    .filter((match) => pixelLength.test(propValue(match)))
    .map((match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0]}`);
}

function propOffenders(
  pattern: RegExp,
  path: string,
  text: string,
  offends: (match: RegExpMatchArray) => boolean,
): string[] {
  return [...text.matchAll(pattern)]
    .filter(offends)
    .map((match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0]}`);
}

function pixelPropOffenders(pattern: RegExp, path: string, text: string): string[] {
  return propOffenders(pattern, path, text, (match) => pixelLength.test(propValue(match)));
}

function codeOutsideStrings(expression: string): string {
  return expression.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""');
}

function isNumericExpression(match: RegExpMatchArray): boolean {
  return match[3] !== undefined && /(?<![\w$])\d/.test(codeOutsideStrings(match[3]));
}

function unwrapInterpolations(text: string): string {
  return text.replace(interpolation, "$1");
}

function interpolatedValue(match: RegExpMatchArray): string {
  const expression = match[3];
  if (expression !== undefined) return literalStringContents(unwrapInterpolations(expression));
  return unwrapInterpolations(match[1] ?? match[2] ?? "");
}

function concatenatesPixelUnit(match: RegExpMatchArray): boolean {
  return match[3] !== undefined && pixelConcatenation.test(match[3]);
}

function sizedPropOffenders(pattern: RegExp, path: string, text: string): string[] {
  return propOffenders(
    pattern,
    path,
    text,
    (match) =>
      pixelLength.test(interpolatedValue(match)) ||
      concatenatesPixelUnit(match) ||
      isNumericExpression(match),
  );
}

function cssLengthPropOffenders(path: string, text: string): string[] {
  return pixelPropOffenders(cssLengthPropNames, path, text);
}

function fontSizePropOffenders(path: string, text: string): string[] {
  return sizedPropOffenders(fontSizeProp, path, text);
}

function heightPropOffenders(path: string, text: string): string[] {
  return sizedPropOffenders(heightProp, path, text);
}

function scriptBlocksOnly(text: string): string {
  const visible: string[] = text.split("").map((char) => (char === "\n" ? "\n" : " "));
  for (const match of text.matchAll(scriptBlock)) {
    const start = (match.index ?? 0) + match[0].indexOf(">") + 1;
    for (let index = 0; index < (match[1] ?? "").length; index++) {
      visible[start + index] = text[start + index] ?? " ";
    }
  }
  return visible.join("");
}

function scriptPixelOffenders(path: string, text: string): string[] {
  return stringPixelOffenders(path, scriptBlocksOnly(text));
}

function undefinedTokenOffenders(path: string, text: string): string[] {
  const tokens = declarationsOf(":root");
  return [...text.matchAll(tokenReference)]
    .filter((match) => tokens[match[1] ?? ""] === undefined)
    .map((match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0]}`);
}

function avatarTokenOffenders(path: string, text: string): string[] {
  return [...text.matchAll(sharedAvatarTokens)].map(
    (match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0]}`,
  );
}

function offendersIn(
  check: (path: string, text: string) => string[],
  files: readonly string[],
): string[] {
  return files.flatMap((path) => check(path, readFileSync(path, "utf8")));
}

describe("tokens de design dans les composants", () => {
  it("n'écrit aucune couleur littérale dans les fichiers de style et les .ts de lib/ui, hors de la feuille de tokens", () => {
    expect(offendersIn(colourOffenders, guardedFiles)).toEqual([]);
  });

  it("n'écrit aucune couleur nommée en valeur CSS dans les fichiers de style, hors de la feuille de tokens", () => {
    expect(offendersIn(namedColourOffenders, guardedFiles)).toEqual([]);
  });

  it("n'écrit aucune taille de police, marge, padding, gap ou line-height en px dans les fichiers de style et les .ts de lib/ui, hors de la feuille de tokens", () => {
    expect(offendersIn(sizeOffenders, guardedFiles)).toEqual([]);
  });

  it("n'écrit aucune hauteur de ligne en px dans la prop lineHeight, dans les fichiers de style et les .ts de lib/ui, hors de la feuille de tokens", () => {
    expect(offendersIn(lineHeightPropOffenders, guardedFiles)).toEqual([]);
  });

  it("n'écrit aucune longueur en px dans un littéral de chaîne ou de template des .ts hors tests", () => {
    expect(offendersIn(stringPixelOffenders, scriptFiles)).toEqual([]);
  });

  it("n'écrit aucune longueur px littérale dans une prop dont le nom finit par Css des composants Svelte", () => {
    expect(offendersIn(cssLengthPropOffenders, svelteFiles)).toEqual([]);
  });

  it('n\'écrit aucune taille de police en px dans la prop fontSize des composants Svelte : px littéral, template dont les interpolations sont des nombres littéraux, concaténation de "px" ou expression qui contient un nombre littéral', () => {
    expect(offendersIn(fontSizePropOffenders, svelteFiles)).toEqual([]);
  });

  it('n\'écrit aucune hauteur en px dans les props height ou minHeight des composants Svelte : px littéral, template dont les interpolations sont des nombres littéraux, concaténation de "px" ou expression qui contient un nombre littéral', () => {
    expect(offendersIn(heightPropOffenders, svelteFiles)).toEqual([]);
  });

  it("n'écrit aucune longueur px dans une chaîne du bloc <script> des composants Svelte", () => {
    expect(offendersIn(scriptPixelOffenders, svelteFiles)).toEqual([]);
  });

  it("chaque jeton --space-*, --size-* ou --fs-* référencé est défini dans :root de theme.css", () => {
    expect(offendersIn(undefinedTokenOffenders, [...styledFiles, ...scriptFiles])).toEqual([]);
  });

  it("n'écrit la teinte de l'avatar principal que dans sa classe partagée", () => {
    expect(offendersIn(avatarTokenOffenders, styledFiles)).toEqual([]);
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

  it("annonce la ligne 2 d'une déclaration posée après un saut de ligne dans style=", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, '<span style="margin: 0;\n  color: white"></span>')).toEqual([
      "lib/ui/Chip.svelte:2 white",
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

  it("signale une couleur nommée littérale dans une chaîne de template de style=", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      namedColourOffenders(chip, `<span style={\`color: \${on ? 'white' : tone}\`}></span>`),
    ).toEqual(["lib/ui/Chip.svelte:1 white"]);
  });

  it("signale une couleur nommée après un } écrit dans une chaîne du template de style=", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      namedColourOffenders(chip, `<span style={\`color: \${on ? '}' : 'white'}\`}></span>`),
    ).toEqual(["lib/ui/Chip.svelte:1 white"]);
  });

  it("signale une couleur nommée entourée de guillemets échappés dans une chaîne de style=", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, `<span style={'color: \\'white\\''}></span>`)).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
    expect(namedColourOffenders(chip, `<span style={"color: \\"white\\""}></span>`)).toEqual([
      "lib/ui/Chip.svelte:1 white",
    ]);
  });

  it("ne signale pas une variable seule ni un token dans un template de style=", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(namedColourOffenders(chip, `<span style={\`color: \${tone}\`}></span>`)).toEqual([]);
    expect(
      namedColourOffenders(
        chip,
        `<span style={\`color: \${on ? 'var(--ok)' : 'var(--tx)'}\`}></span>`,
      ),
    ).toEqual([]);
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
      "lib/ui/Chip.svelte:1 padding: 12px",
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

  it("signale une longueur px dans une chaîne de script, pas une référence à un token", () => {
    const settings = join(sourceRoot, "features", "settingsLayout.ts");
    expect(stringPixelOffenders(settings, 'const stacked = "20px 16px 0";')).toEqual([
      "features/settingsLayout.ts:1 20px",
      "features/settingsLayout.ts:1 16px",
    ]);
    expect(
      stringPixelOffenders(settings, 'const stacked = "var(--space-20) var(--space-16) 0";'),
    ).toEqual([]);
  });

  it("signale la teinte de l'avatar principal recopiée hors de la classe partagée", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      avatarTokenOffenders(
        chip,
        "<style>\n  .chip {\n    background: var(--claude-tile);\n  }\n</style>",
      ),
    ).toEqual(["lib/ui/Chip.svelte:3 var(--claude-tile)"]);
  });

  it("signale une hauteur de ligne en px dans un bloc CSS, et pas une hauteur tokenisée", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      sizeOffenders(chip, "<style>\n  .chip {\n    line-height: 17.4px;\n  }\n</style>"),
    ).toEqual(["lib/ui/Chip.svelte:3 line-height: 17.4px"]);
    expect(
      sizeOffenders(chip, "<style>\n  .chip {\n    line-height: var(--lh-17-4);\n  }\n</style>"),
    ).toEqual([]);
  });

  it("signale une hauteur de ligne px passée à la prop lineHeight, sur la ligne qui la porte", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(lineHeightPropOffenders(chip, '<Text lineHeight="17.4px"></Text>')).toEqual([
      'lib/ui/Chip.svelte:1 lineHeight="17.4px"',
    ]);
    expect(lineHeightPropOffenders(chip, "<Text\n  lineHeight={'19px'}></Text>")).toEqual([
      "lib/ui/Chip.svelte:2 lineHeight={'19px'}",
    ]);
  });

  it("ne signale pas la prop lineHeight tokenisée ni sans unité", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      lineHeightPropOffenders(
        chip,
        '<Text lineHeight="var(--lh-17-4)"></Text><Text lineHeight="1.55"></Text>',
      ),
    ).toEqual([]);
  });

  it("signale une longueur px sur la ligne suivante d'un template multiligne", () => {
    const settings = join(sourceRoot, "features", "settingsLayout.ts");
    expect(stringPixelOffenders(settings, "const stacked = `\n  28px 40px 0`;")).toEqual([
      "features/settingsLayout.ts:2 28px",
      "features/settingsLayout.ts:2 40px",
    ]);
  });

  it("signale une longueur px dans paddingCss ou maxWidthCss, littérale ou dans une expression", () => {
    const card = join(libraryRoot, "Card.svelte");
    expect(
      cssLengthPropOffenders(
        card,
        '<Stack paddingCss="8px 0" gapCss={on ? "4px" : "var(--space-4)"}></Stack>',
      ),
    ).toEqual([
      'lib/ui/Card.svelte:1 paddingCss="8px 0"',
      'lib/ui/Card.svelte:1 gapCss={on ? "4px" : "var(--space-4)"}',
    ]);
    expect(cssLengthPropOffenders(card, "<Stack maxWidthCss={'-4px'}></Stack>")).toEqual([
      "lib/ui/Card.svelte:1 maxWidthCss={'-4px'}",
    ]);
  });

  it("ne signale pas paddingCss ou marginCss tokenisés, ni la valeur 0", () => {
    const card = join(libraryRoot, "Card.svelte");
    expect(
      cssLengthPropOffenders(
        card,
        '<Stack paddingCss="var(--space-8) 0" marginCss="calc(var(--space-4) * -1) 0 0"></Stack>',
      ),
    ).toEqual([]);
  });

  it("signale une taille px dans la prop fontSize d'un composant Svelte", () => {
    const text = join(libraryRoot, "Text.svelte");
    expect(fontSizePropOffenders(text, '<Text fontSize="13.5px" weight={600}></Text>')).toEqual([
      'lib/ui/Text.svelte:1 fontSize="13.5px"',
    ]);
    expect(fontSizePropOffenders(text, '<Text fontSize="var(--fs-13-5)"></Text>')).toEqual([]);
  });

  it("signale une hauteur numérique littérale dans height ou minHeight, y compris dans une expression", () => {
    const stack = join(libraryRoot, "Stack.svelte");
    expect(
      heightPropOffenders(stack, "<Stack height={24} minHeight={on ? undefined : 43}></Stack>"),
    ).toEqual([
      "lib/ui/Stack.svelte:1 height={24}",
      "lib/ui/Stack.svelte:1 minHeight={on ? undefined : 43}",
    ]);
  });

  it("ne signale pas une hauteur tokenisée, une variable ou un nombre dans une chaîne de height", () => {
    const stack = join(libraryRoot, "Stack.svelte");
    expect(
      heightPropOffenders(
        stack,
        '<Stack height="var(--space-24)" minHeight={rowHeight} style:height={h}></Stack>',
      ),
    ).toEqual([]);
  });

  it("signale une longueur px dans une chaîne du bloc <script> d'un composant, pas dans son balisage", () => {
    const picker = join(libraryRoot, "PickerSplit.svelte");
    expect(
      scriptPixelOffenders(
        picker,
        '<script lang="ts">\nconst columns = [{ width: "150px" }];\n</script>\n<div style="width: 10px"></div>',
      ),
    ).toEqual(["lib/ui/PickerSplit.svelte:2 150px"]);
  });

  it("signale un jeton --space-* ou --fs-* absent de :root", () => {
    const card = join(libraryRoot, "Card.svelte");
    expect(undefinedTokenOffenders(card, '<Stack gapCss="var(--space-999)"></Stack>')).toEqual([
      "lib/ui/Card.svelte:1 var(--space-999)",
    ]);
    expect(undefinedTokenOffenders(card, '<Stack gapCss="var(--space-16)"></Stack>')).toEqual([]);
  });

  it("signale un jeton --size-* absent de :root", () => {
    const card = join(libraryRoot, "Card.svelte");
    expect(undefinedTokenOffenders(card, '<Stack height="var(--size-999)"></Stack>')).toEqual([
      "lib/ui/Card.svelte:1 var(--size-999)",
    ]);
  });

  it("signale une hauteur px en chaîne ou en template dans height et minHeight", () => {
    const chip = join(libraryRoot, "Chip.svelte");
    expect(
      heightPropOffenders(chip, '<Chip height="22px"></Chip>\n<Stack minHeight={`46px`}></Stack>'),
    ).toEqual(['lib/ui/Chip.svelte:1 height="22px"', "lib/ui/Chip.svelte:2 minHeight={`46px`}"]);
  });

  it('signale une hauteur px interpolée dans un template, construite par concaténation de "px" ou calculée avec un nombre littéral', () => {
    const stack = join(libraryRoot, "Stack.svelte");
    expect(
      heightPropOffenders(
        stack,
        `<Stack height={\`\${43}px\`}></Stack>\n<Stack height={"46" + "px"}></Stack>\n<Stack minHeight={'46' + 'px'}></Stack>\n<Stack height={size * .5}></Stack>\n<Stack minHeight={size * -4}></Stack>`,
      ),
    ).toEqual([
      `lib/ui/Stack.svelte:1 height={\`\${43}px\`}`,
      'lib/ui/Stack.svelte:2 height={"46" + "px"}',
      "lib/ui/Stack.svelte:3 minHeight={'46' + 'px'}",
      "lib/ui/Stack.svelte:4 height={size * .5}",
      "lib/ui/Stack.svelte:5 minHeight={size * -4}",
    ]);
  });

  it("ne signale pas le fallback style:font-size de Badge, qui est une directive style: et non la prop fontSize", () => {
    const badge = join(libraryRoot, "Badge.svelte");
    expect(
      fontSizePropOffenders(
        badge,
        `<span style:font-size={fontSize ?? \`\${Math.round(size * 0.5)}px\`}></span>`,
      ),
    ).toEqual([]);
  });

  it("signale une taille numérique dans fontSize", () => {
    const badge = join(libraryRoot, "Badge.svelte");
    expect(fontSizePropOffenders(badge, "<Badge fontSize={8} />")).toEqual([
      "lib/ui/Badge.svelte:1 fontSize={8}",
    ]);
  });

  it("signale une longueur px dans une prop Css quelconque, comme metaIndentCss", () => {
    const provider = join(sourceRoot, "features", "ProvidersSettings.svelte");
    expect(
      cssLengthPropOffenders(provider, '<MetaBelow metaIndentCss="calc(22px + 12px)"></MetaBelow>'),
    ).toEqual(['features/ProvidersSettings.svelte:1 metaIndentCss="calc(22px + 12px)"']);
  });
});
