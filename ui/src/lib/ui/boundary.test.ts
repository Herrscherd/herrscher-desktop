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
const attributeValue = String.raw`(?<=<[A-Za-z][^<>]*\s)[\w:-]+\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'{}<>]+))`;
const markupValue = new RegExp(String.raw`${attributeValue}|<style[^>]*>([\s\S]*?)<\/style>`, "g");
const scriptBlock = /<script[^>]*>([\s\S]*?)<\/script>/g;
const stringLiteral = /"([^"\n]*)"|'([^'\n]*)'|\x60([^\x60]*)\x60/g;

type SourceKind = "markup" | "script" | "sheet";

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

function capturedGroups(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].map(
    (match) => match.slice(1).find((group) => group !== undefined) ?? "",
  );
}

function scriptValues(code: string): string[] {
  return capturedGroups(code, stringLiteral);
}

function topLevelExpressions(markup: string): string[] {
  const expressions: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < markup.length; index += 1) {
    const character = markup[index];
    if (character === "{") {
      start = depth === 0 ? index + 1 : start;
      depth += 1;
    } else if (character === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0) {
        expressions.push(markup.slice(start, index));
      }
    }
  }
  return expressions;
}

function markupValues(source: string): string[] {
  const markup = markupOf(source);
  const code = [
    ...capturedGroups(source, scriptBlock),
    ...topLevelExpressions(markup.replace(markupValue, "")),
  ];
  return [...capturedGroups(markup, markupValue), ...code.flatMap(scriptValues)];
}

function styleValues(source: string, kind: SourceKind): string[] {
  if (kind === "sheet") {
    return [source];
  }
  return kind === "script" ? scriptValues(source) : markupValues(source);
}

function kindOf(relativePath: string): SourceKind {
  if (relativePath.endsWith(".css")) {
    return "sheet";
  }
  return relativePath.endsWith(".svelte") ? "markup" : "script";
}

function namedColours(text: string): string[] {
  return [...text.matchAll(colourToken)].map((match) => match[0]);
}

function functionalColours(text: string): string[] {
  return [...text.matchAll(functionalColourPattern)].map((match) => match[0]);
}

function rawColours(source: string, kind: SourceKind): string[] {
  return styleValues(source, kind).flatMap((value) => [
    ...functionalColours(value),
    ...namedColours(value),
  ]);
}

function unexcepted(relativePath: string, source: string): string[] {
  const exception = storedValueExceptions.find((entry) => entry.file === relativePath);
  const declaration = exception?.declaration;
  const scanned = declaration === undefined ? source : source.replace(declaration, "");
  const excepted = exception?.values ?? [];
  return rawColours(scanned, kindOf(relativePath)).filter((colour) => !excepted.includes(colour));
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

  it("finds a named colour in any value of a script, the same way as in markup", () => {
    expect(rawColours('const border = "1px solid white";', "script")).toEqual(["white"]);
    expect(rawColours('const fallback = "var(--x, white)";', "script")).toEqual(["white"]);
    expect(rawColours('const fill = "linear-gradient(white, black)";', "script")).toEqual([
      "white",
      "black",
    ]);
    expect(rawColours('const stop = "50% white";', "script")).toEqual(["white"]);
    expect(rawColours('const label = "the white cat";', "script")).toEqual(["white"]);
    expect(rawColours("const tint = 'white';", "script")).toEqual(["white"]);
    expect(rawColours("const tint = `white`;", "script")).toEqual(["white"]);
  });

  it("finds a named colour in the script, the expressions and the style block of a screen", () => {
    expect(rawColours('<script>const tint = "white";</script><Stack></Stack>', "markup")).toEqual([
      "white",
    ]);
    expect(rawColours('<Text tone={busy ? "white" : "mu"}>x</Text>', "markup")).toEqual(["white"]);
    expect(rawColours("<style>p { color: white; }</style>", "markup")).toEqual(["white"]);
  });

  it("finds a named colour in an expression that holds nested braces", () => {
    expect(
      rawColours('<Text tone={busy ? "white" : t("k", { count: 1 })}>x</Text>', "markup"),
    ).toEqual(["white"]);
    expect(
      rawColours('<span style={{ ...theme({ a: 1 }), color: "white" }}></span>', "markup"),
    ).toEqual(["white"]);
  });

  it("finds a named colour in any attribute of a component", () => {
    expect(rawColours('<Badge bg="white">x</Badge>', "markup")).toEqual(["white"]);
    expect(rawColours("<Badge bg='white'>x</Badge>", "markup")).toEqual(["white"]);
  });

  it("scans each file by its kind", () => {
    expect(unexcepted(join("features", "fonts.css"), "body { border: 1px solid white; }")).toEqual([
      "white",
    ]);
    expect(
      unexcepted(join("features", "Probe.svelte"), "<p>l'orange est là, c'est \"white\" fini</p>"),
    ).toEqual([]);
  });

  it("finds a raw colour when there is one", () => {
    expect(
      rawColours('<span style="color: #fff; background: rgba(0, 0, 0, 0.5)"></span>', "markup"),
    ).toEqual(["#fff", "rgba("]);
  });

  it("finds a named colour in a style attribute", () => {
    expect(rawColours('<span style="color: white"></span>', "markup")).toEqual(["white"]);
  });

  it("finds a named colour given as a style directive", () => {
    expect(rawColours('<span style:color="white"></span>', "markup")).toEqual(["white"]);
  });

  it("finds a named colour as a whole token in a style value", () => {
    expect(rawColours('<span style="border: 1px solid white"></span>', "markup")).toEqual([
      "white",
    ]);
    expect(rawColours('<span style="box-shadow: 0 0 0 1px black"></span>', "markup")).toEqual([
      "black",
    ]);
    expect(rawColours('<span style="background: var(--x, white)"></span>', "markup")).toEqual([
      "white",
    ]);
  });

  it("finds a named colour in an svg presentation attribute", () => {
    expect(rawColours("<svg fill=white></svg>", "markup")).toEqual(["white"]);
    expect(rawColours('<svg fill="white"></svg>', "markup")).toEqual(["white"]);
  });

  it("finds a named colour in a style sheet", () => {
    expect(rawColours("body { border: 1px solid white; }", "sheet")).toEqual(["white"]);
  });

  it("finds a named colour that is a whole script string", () => {
    expect(rawColours('const tint = "white";', "script")).toEqual(["white"]);
  });

  it("finds a hex colour exported from a script module", () => {
    expect(rawColours('export const tint = "#fff";', "script")).toEqual(["#fff"]);
  });

  it("finds a modern colour function", () => {
    expect(rawColours("background: oklab(0.7 0 0);", "sheet")).toEqual(["oklab("]);
  });

  it("ignores identifiers that merely contain a colour name", () => {
    expect(
      rawColours('const whiteList = ["white-list"]; whiteList.push(whiteList);', "script"),
    ).toEqual([]);
    expect(rawColours('<span style="color: whiteList"></span>', "markup")).toEqual([]);
  });

  it("ignores words and keys that merely contain or name a colour", () => {
    expect(rawColours('<span style="status: greenhouse"></span>', "markup")).toEqual([]);
    expect(rawColours('<span style="red: 1"></span>', "markup")).toEqual([]);
    expect(rawColours('t("fleet.surface.telegram");', "script")).toEqual([]);
    expect(rawColours("<p>Gold status</p>", "markup")).toEqual([]);
    expect(rawColours("<p>l'orange est là, c'est \"white\" fini</p>", "markup")).toEqual([]);
    expect(rawColours('<p>a = "white", voir #445 et rgb(</p>', "markup")).toEqual([]);
  });

  it("allows the keywords transparent and currentColor", () => {
    expect(
      rawColours('<span style="color: transparent; fill: currentColor"></span>', "markup"),
    ).toEqual([]);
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
