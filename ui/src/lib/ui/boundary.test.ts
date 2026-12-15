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

const rawColourPattern = new RegExp(
  String.raw`#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch|color-mix|color)\(|(?<=:\s{0,3})${colourName}(?![\w-])|(["'\x60])\s*${colourName}\s*\1`,
  "gi",
);

const agentColourPresets = {
  file: join("model", "agentFields.ts"),
  values: ["#fca5a5", "#fdba74", "#5eead4", "#f0abfc", "teal", "fuchsia"],
};

const accentIdentifiers = {
  file: join("model", "profile.ts"),
  values: ["indigo", "teal"],
};

const storedValueExceptions = [agentColourPresets, accentIdentifiers];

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
  return ["model", "features"]
    .flatMap((folder) => filesUnder(join(sourceRoot, folder), [".ts"]))
    .filter((file) => !file.endsWith(".test.ts"));
}

function markupOf(source: string): string {
  return source.replace(/<script[\s\S]*?<\/script>/g, "");
}

function nativeTags(markup: string): string[] {
  return [...markup.matchAll(/<([a-z][a-z0-9-]*)[\s/>]/g)].map((match) => match[1] ?? "");
}

function rawColours(source: string): string[] {
  return [...source.matchAll(rawColourPattern)].map((match) =>
    match[0].replaceAll(/["'`]/g, "").trim(),
  );
}

function unexcepted(relativePath: string, source: string): string[] {
  const excepted = storedValueExceptions.find((entry) => entry.file === relativePath)?.values ?? [];
  return rawColours(source).filter((colour) => !excepted.includes(colour));
}

const svelteSources = filesUnder(sourceRoot, [".svelte"]);
const colourSources = [...svelteSources, ...scriptFiles()];

describe("app code outside lib/ui", () => {
  it("has screens to check", () => {
    expect(svelteSources.length).toBeGreaterThan(0);
    expect(scriptFiles().length).toBeGreaterThan(0);
  });

  it.each(svelteSources.map((file) => [relative(sourceRoot, file), file]))(
    "%s uses only library components",
    (_, file) => {
      const markup = markupOf(readFileSync(file, "utf8"));
      expect(nativeTags(markup)).toEqual([]);
    },
  );

  it.each(colourSources.map((file) => [relative(sourceRoot, file), file]))(
    "%s uses no raw colour, only tokens or Hue",
    (relativePath, file) => {
      expect(unexcepted(relativePath, readFileSync(file, "utf8"))).toEqual([]);
    },
  );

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

  it("finds a hex colour exported from a script module", () => {
    expect(rawColours('export const tint = "#fff";')).toEqual(["#fff"]);
  });

  it("finds a modern colour function", () => {
    expect(rawColours("background: oklab(0.7 0 0);")).toEqual(["oklab("]);
  });

  it("ignores identifiers that merely contain a colour name", () => {
    expect(rawColours('const whiteList = ["white-list"]; whiteList.push(whiteList);')).toEqual([]);
  });

  it("allows the keywords transparent and currentColor", () => {
    expect(rawColours("color: transparent; fill: currentColor;")).toEqual([]);
  });

  it("accepts the stored presets of the profile only in their own file", () => {
    expect(unexcepted(join("model", "agentFields.ts"), '["#5eead4", "teal"]')).toEqual([]);
    expect(unexcepted(join("features", "agentFields.ts"), '["#5eead4", "teal"]')).toEqual([
      "#5eead4",
      "teal",
    ]);
  });

  it("finds a native tag and a style block when they are there", () => {
    expect(
      nativeTags(
        markupOf('<script>let a = "<div>";</script><Stack><div></div><style></style></Stack>'),
      ),
    ).toEqual(["div", "style"]);
  });
});
