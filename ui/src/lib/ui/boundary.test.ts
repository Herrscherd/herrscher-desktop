import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(import.meta.dirname, "..", "..");
const libraryRoot = join(sourceRoot, "lib", "ui");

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
  "transparent",
  "currentcolor",
];

const allowedColourKeywords = new Set(["transparent", "currentcolor"]);
const forbiddenColourNames = cssColourKeywords.filter((name) => !allowedColourKeywords.has(name));
const colourName = `(?:${forbiddenColourNames.join("|")})`;

const functionalColourPattern =
  /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch|color-mix|color)\(/gi;
const colourToken = new RegExp(
  String.raw`(?<=^|[\s,(;"'\x60=:])${colourName}(?=$|[\s,);"'\x60}])`,
  "gi",
);
const wholeColour = new RegExp(String.raw`^\s*${colourName}\s*$`, "i");
const styleAttribute = String.raw`(?:style(?::[\w-]+)?|fill|stroke|stop-color|flood-color|lighting-color|color)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^}]*)\}|([^\s"'{}<>]+))`;
const styleSpan = new RegExp(
  String.raw`${styleAttribute}|<style[^>]*>([\s\S]*?)<\/style>|"([^"\n]*)"|'([^'\n]*)'|\x60([^\x60]*)\x60`,
  "g",
);

interface StoredValueException {
  file: string;
  values?: readonly string[];
  declaration?: RegExp;
}

const storedValueExceptions: readonly StoredValueException[] = [
  {
    file: join("model", "agentFields.ts"),
    values: ["#fca5a5", "#fdba74", "#5eead4", "#f0abfc", "teal", "fuchsia"],
  },
  {
    file: join("model", "profile.ts"),
    declaration: /export const accents = \[[^\]]*\] as const;/,
  },
];

function filesUnder(directory: string, extensions: readonly string[]): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return path === libraryRoot ? [] : filesUnder(path, extensions);
    }
    return extensions.some((extension) => entry.name.endsWith(extension)) ? [path] : [];
  });
}

function scriptFiles(): string[] {
  return filesUnder(sourceRoot, [".ts"]).filter((file) => !file.endsWith(".test.ts"));
}

function styleSheets(): string[] {
  return filesUnder(sourceRoot, [".css"]).filter((file) => file !== join(sourceRoot, "theme.css"));
}

function markupOf(source: string): string {
  return source.replace(/<script[\s\S]*?<\/script>/g, "");
}

function nativeTags(markup: string): string[] {
  return [...markup.matchAll(/<([a-z][a-z0-9-]*)[\s/>]/g)].map((match) => match[1] ?? "");
}

const cssValueShape =
  /var\(|\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw)\b|\b(?:solid|dashed|dotted|double|inset|outset)\b/;

function isStyleLiteral(text: string): boolean {
  return wholeColour.test(text) || /[\w-]+\s*:/.test(text) || cssValueShape.test(text);
}

function styleValues(source: string): string[] {
  return [...source.matchAll(styleSpan)].flatMap((match) => {
    const attribute = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (attribute !== undefined) {
      return [attribute];
    }
    if (match[5] !== undefined) {
      return [match[5]];
    }
    const literal = match[6] ?? match[7] ?? match[8] ?? "";
    return isStyleLiteral(literal) ? [literal] : [];
  });
}

function namedColours(text: string): string[] {
  return [...text.matchAll(colourToken)].map((match) => match[0]);
}

function rawColours(source: string, wholeIsStyle = false): string[] {
  const functional = [...source.matchAll(functionalColourPattern)].map((match) => match[0]);
  const styled = wholeIsStyle ? [source] : styleValues(source);
  return [...functional, ...styled.flatMap(namedColours)];
}

function unexcepted(relativePath: string, source: string): string[] {
  const exception = storedValueExceptions.find((entry) => entry.file === relativePath);
  const declaration = exception?.declaration;
  const scanned = declaration === undefined ? source : source.replace(declaration, "");
  const excepted = exception?.values ?? [];
  return rawColours(scanned, relativePath.endsWith(".css")).filter(
    (colour) => !excepted.includes(colour),
  );
}

const svelteSources = filesUnder(sourceRoot, [".svelte"]);

describe("app code outside lib/ui", () => {
  it("has screens, scripts and style sheets to check", () => {
    expect(svelteSources.length).toBeGreaterThan(0);
    expect(scriptFiles().length).toBeGreaterThan(0);
    expect(styleSheets().length).toBeGreaterThan(0);
  });

  it.each(svelteSources.map((file) => [relative(sourceRoot, file), file]))(
    "%s uses only library components",
    (_, file) => {
      const markup = markupOf(readFileSync(file, "utf8"));
      expect(nativeTags(markup)).toEqual([]);
    },
  );

  it.each(
    [svelteSources, scriptFiles(), styleSheets()]
      .flat()
      .map((file) => [relative(sourceRoot, file), file]),
  )("%s uses no raw colour, only tokens or Hue", (relativePath, file) => {
    expect(unexcepted(relativePath, readFileSync(file, "utf8"))).toEqual([]);
  });

  it("finds a named colour in a style value held by a script literal", () => {
    expect(rawColours('const border = "1px solid white";')).toEqual(["white"]);
    expect(rawColours('const fallback = "var(--x, white)";')).toEqual(["white"]);
  });

  it("ignores a colour word in prose held by a script literal", () => {
    expect(rawColours('const label = "the white cat";')).toEqual([]);
  });

  it("finds a raw colour when there is one", () => {
    expect(rawColours('<span style="color: #fff; background: rgba(0, 0, 0, 0.5)"></span>')).toEqual(
      ["#fff", "rgba("],
    );
  });

  it("finds a named colour in a style attribute", () => {
    expect(rawColours('<span style="color: white"></span>')).toEqual(["white"]);
  });

  it("finds a named colour given as a style directive", () => {
    expect(rawColours('<span style:color="white"></span>')).toEqual(["white"]);
  });

  it("finds a named colour as a whole token in a style value", () => {
    expect(rawColours('<span style="border: 1px solid white"></span>')).toEqual(["white"]);
    expect(rawColours('<span style="box-shadow: 0 0 0 1px black"></span>')).toEqual(["black"]);
    expect(rawColours('<span style="background: var(--x, white)"></span>')).toEqual(["white"]);
  });

  it("finds a named colour in an svg presentation attribute", () => {
    expect(rawColours("<svg fill=white></svg>")).toEqual(["white"]);
    expect(rawColours('<svg fill="white"></svg>')).toEqual(["white"]);
  });

  it("finds a named colour in a style sheet", () => {
    expect(rawColours("body { border: 1px solid white; }", true)).toEqual(["white"]);
  });

  it("finds a named colour that is a whole script string", () => {
    expect(rawColours('const tint = "white";')).toEqual(["white"]);
  });

  it("finds a hex colour exported from a script module", () => {
    expect(rawColours('export const tint = "#fff";')).toEqual(["#fff"]);
  });

  it("finds a modern colour function", () => {
    expect(rawColours("background: oklab(0.7 0 0);")).toEqual(["oklab("]);
  });

  it("ignores identifiers that merely contain a colour name", () => {
    expect(rawColours('const whiteList = ["white-list"]; whiteList.push(whiteList);')).toEqual([]);
    expect(rawColours('<span style="color: whiteList"></span>')).toEqual([]);
  });

  it("ignores words and keys that merely contain or name a colour", () => {
    expect(rawColours('<span style="status: greenhouse"></span>')).toEqual([]);
    expect(rawColours('<span style="red: 1"></span>')).toEqual([]);
    expect(rawColours('t("fleet.surface.telegram");')).toEqual([]);
    expect(rawColours("<p>Gold status</p>")).toEqual([]);
  });

  it("allows the keywords transparent and currentColor", () => {
    expect(rawColours('<span style="color: transparent; fill: currentColor"></span>')).toEqual([]);
  });

  it("accepts the stored presets of the profile only in their own file", () => {
    expect(unexcepted(join("model", "agentFields.ts"), '["#5eead4", "teal"]')).toEqual([]);
    expect(unexcepted(join("features", "agentFields.ts"), '["#5eead4", "teal"]')).toEqual([
      "#5eead4",
      "teal",
    ]);
  });

  it("accepts the accent constant of the profile and nothing else", () => {
    expect(
      unexcepted(
        join("model", "profile.ts"),
        'export const accents = ["indigo", "teal", "amber"] as const;',
      ),
    ).toEqual([]);
    expect(
      unexcepted(
        join("model", "profile.ts"),
        'export const accents = ["indigo"] as const;\nconst surface = "#fff";',
      ),
    ).toEqual(["#fff"]);
  });

  it("finds a native tag and a style block when they are there", () => {
    expect(
      nativeTags(
        markupOf('<script>let a = "<div>";</script><Stack><div></div><style></style></Stack>'),
      ),
    ).toEqual(["div", "style"]);
  });
});
