import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse } from "svelte/compiler";
import ts from "typescript";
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
const colourToken = new RegExp(String.raw`(?<![\p{L}\w.$-])${colourName}(?![\p{L}\w.:$-])`, "giu");
type SourceKind = "markup" | "script" | "sheet";

interface StoredValueException {
  file: string;
  declaration: RegExp;
}

const storedValueExceptions: readonly StoredValueException[] = [
  {
    file: join("model", "agentFields.ts"),
    declaration:
      /export const (?:colorPresets|creationColors): readonly string\[\] = \[\s*(?:"#[0-9a-f]{6}",?\s*)*\];/g,
  },
  {
    file: join("fixture", "agentProfile.ts"),
    declaration: /const storedColors = \{\s*(?:\w+: "#[0-9a-f]{6}",\s*)*\};/,
  },
  {
    file: join("fixture", "gateways.ts"),
    declaration: /identity: "bot \w+#\d{4}, /,
  },
  {
    file: join("fixture", "skills.ts"),
    declaration:
      /host: "white",|session: "vogt #1036",|const skillProjections = \[\s*(?:\{[^}]*color: "#[0-9a-f]{6}"[^}]*\},\s*)*\];/g,
  },
  {
    file: join("model", "profile.ts"),
    declaration: /export const accents = \[[^\]]*\] as const;/,
  },
];

function filesUnder(
  directory: string,
  extensions: readonly string[],
  skippedDirectory: string | null = libraryRoot,
): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return path === skippedDirectory ? [] : filesUnder(path, extensions, skippedDirectory);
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

type SvelteNode = Record<string, unknown>;

function isNode(value: unknown): value is SvelteNode {
  return typeof value === "object" && value !== null;
}

function svelteStrings(node: unknown, strings: string[]): void {
  if (Array.isArray(node)) {
    for (const child of node) {
      svelteStrings(child, strings);
    }
    return;
  }
  if (!isNode(node)) {
    return;
  }
  if (node.type === "Literal" && typeof node.value === "string") {
    strings.push(node.value);
    return;
  }
  if (
    node.type === "TemplateElement" &&
    isNode(node.value) &&
    typeof node.value.cooked === "string"
  ) {
    strings.push(node.value.cooked);
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (key === "value" && Array.isArray(child)) {
      for (const part of child) {
        if (isNode(part) && part.type === "Text" && typeof part.data === "string") {
          strings.push(part.data);
        } else {
          svelteStrings(part, strings);
        }
      }
    } else {
      svelteStrings(child, strings);
    }
  }
}

function svelteValues(source: string): string[] {
  const root = parse(source, { modern: true });
  const strings: string[] = [];
  svelteStrings([root.instance, root.module, root.fragment], strings);
  if (root.css !== null) {
    strings.push(source.slice(root.css.content.start, root.css.content.end));
  }
  return strings;
}

function nativeName(node: SvelteNode): string {
  if (node.type === "RegularElement" && typeof node.name === "string") {
    return node.name;
  }
  if (node.type !== "SvelteElement") {
    return "";
  }
  const tag = node.tag;
  return isNode(tag) && tag.type === "Literal" && typeof tag.value === "string"
    ? tag.value
    : "svelte:element";
}

function regularElementNames(node: unknown): string[] {
  if (Array.isArray(node)) {
    return node.flatMap(regularElementNames);
  }
  if (!isNode(node)) {
    return [];
  }
  const own = [nativeName(node)].filter((name) => name !== "");
  return [...own, ...Object.values(node).flatMap(regularElementNames)];
}

function nativeTags(source: string): string[] {
  return regularElementNames(parse(source, { modern: true }).fragment);
}

function scriptValues(code: string): string[] {
  const strings: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      strings.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile("value.ts", code, ts.ScriptTarget.Latest));
  return strings;
}

function styleValues(source: string, kind: SourceKind): string[] {
  if (kind === "sheet") {
    return [source];
  }
  return kind === "script" ? scriptValues(source) : svelteValues(source);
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
  const scanned = exception === undefined ? source : source.replace(exception.declaration, "");
  return rawColours(scanned, kindOf(relativePath));
}

const svelteSources = filesUnder(sourceRoot, [".svelte"]);

const bridgeRoot = join(sourceRoot, "bridge");

const boundaryTest = join(libraryRoot, "boundary.test.ts");

function tauriReferences(source: string): string[] {
  return [...source.matchAll(/@tauri-apps\/api|__TAURI/g)].map((match) => match[0]);
}

function outsideBridgeSources(): string[] {
  return filesUnder(sourceRoot, [".ts", ".svelte", ".js", ".json", ".html", ".css"], null).filter(
    (file) => !file.startsWith(bridgeRoot + sep) && file !== boundaryTest,
  );
}

describe("app code outside lib/ui", () => {
  it("has screens, scripts and style sheets to check", () => {
    expect(svelteSources.length).toBeGreaterThan(0);
    expect(scriptFiles().length).toBeGreaterThan(0);
    expect(styleSheets().length).toBeGreaterThan(0);
  });

  it.each(svelteSources.map((file) => [relative(sourceRoot, file), file]))(
    "%s uses only library components",
    (_, file) => {
      expect(nativeTags(readFileSync(file, "utf8"))).toEqual([]);
    },
  );

  it.each(outsideBridgeSources().map((file) => [relative(sourceRoot, file), file]))(
    "%s reaches Tauri only through the bridge",
    (_, file) => {
      expect(tauriReferences(readFileSync(file, "utf8"))).toEqual([]);
    },
  );

  it("finds every form of a Tauri reference, and nothing else", () => {
    expect(tauriReferences('import { invoke } from "@tauri-apps/api/core";')).toEqual([
      "@tauri-apps/api",
    ]);
    expect(tauriReferences('import * as core from "@tauri-apps/api/core";')).toEqual([
      "@tauri-apps/api",
    ]);
    expect(tauriReferences('const core = await import("@tauri-apps/api/core");')).toEqual([
      "@tauri-apps/api",
    ]);
    expect(
      tauriReferences('const { invoke: call } = await import("@tauri-apps/api/webview");'),
    ).toEqual(["@tauri-apps/api"]);
    expect(tauriReferences('await window.__TAURI_INTERNALS__.invoke("daemon_start");')).toEqual([
      "__TAURI",
    ]);
    expect(tauriReferences('await window["__TAURI_INTERNALS__"].invoke("daemon_start");')).toEqual([
      "__TAURI",
    ]);
    expect(tauriReferences("await commands.daemonStart(); invoke('daemon_start');")).toEqual([]);
  });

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

  it("tells a colour from the start of an accented word", () => {
    expect(rawColours('const title = "Reprise après redémarrage";', "script")).toEqual([]);
    expect(rawColours('const colour = "red";', "script")).toEqual(["red"]);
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

  it("accepts the stored presets of the profile only in their own declaration", () => {
    const presets = 'export const colorPresets: readonly string[] = ["#5eead4", "#fca5a5"];';
    expect(unexcepted(join("model", "agentFields.ts"), presets)).toEqual([]);
    expect(
      unexcepted(join("model", "agentFields.ts"), `${presets}\nconst other = "teal";`),
    ).toEqual(["teal"]);
    expect(unexcepted(join("features", "agentFields.ts"), presets)).toEqual(["#5eead4", "#fca5a5"]);
    const widened = presets.replace("];", ', "white"];');
    expect(unexcepted(join("model", "agentFields.ts"), widened)).toEqual([
      "#5eead4",
      "#fca5a5",
      "white",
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

  it("finds a named colour in an attribute that follows an arrow function or a greater-than sign", () => {
    expect(
      rawColours('<Button onclick={() => go()} style="color: white">x</Button>', "markup"),
    ).toEqual(["white"]);
    expect(rawColours('<Badge title="a > b" bg="white">x</Badge>', "markup")).toEqual(["white"]);
    expect(rawColours('<Badge onclick={() => x} bg="white">x</Badge>', "markup")).toEqual([
      "white",
    ]);
  });

  it("finds a named colour after an expression whose string holds a brace", () => {
    expect(rawColours('<Text tone={b ? "}" : "white"}>x</Text>', "markup")).toEqual(["white"]);
    expect(rawColours('<Text tone={b ? "{" : "white"}>x</Text>', "markup")).toEqual(["white"]);
  });

  it("finds a named colour after an escaped quote in a script string", () => {
    expect(rawColours('const tint = "a\\"b"; const other = "white";', "script")).toEqual(["white"]);
  });

  it("finds a named colour in each piece of a template literal with a substitution", () => {
    expect(rawColours(`const fill = \`white \${size} black\`;`, "script")).toEqual([
      "white",
      "black",
    ]);
  });

  it("finds a named colour glued to a flag, a comment, an equals sign or a colon", () => {
    expect(rawColours('<span style="color: white!important"></span>', "markup")).toEqual(["white"]);
    expect(rawColours('const tint = "white!important";', "script")).toEqual(["white"]);
    expect(rawColours("body { color: white!important; }", "sheet")).toEqual(["white"]);
    expect(rawColours('<span style="color:white/* x */"></span>', "markup")).toEqual(["white"]);
    expect(rawColours('const pair = "fill=white";', "script")).toEqual(["white"]);
    expect(rawColours('const pair = "fill:white";', "script")).toEqual(["white"]);
  });

  it("ignores a colour name inside a key, a custom property or a dotted name", () => {
    expect(rawColours('t("theme.white");', "script")).toEqual([]);
    expect(rawColours('const fill = "var(--white)";', "script")).toEqual([]);
    expect(rawColours('const name = "$white";', "script")).toEqual([]);
  });

  it("finds a named colour in every block, tag and directive of a screen", () => {
    const screens = [
      '<script module>const tint = "white";</script>',
      '{#if open}<Text tone={"white"}>x</Text>{/if}',
      '{#each items as item}<Text tone={"white"}>x</Text>{/each}',
      '{#await job then done}<Text tone={"white"}>x</Text>{/await}',
      '{#snippet row()}<Text tone={"white"}>x</Text>{/snippet}',
      '{#if open}{@const tint = "white"}<Text tone={tint}>x</Text>{/if}',
      '<Field bind:value={choices["white"]} />',
      '<svelte:element this={tag} style="color: white"></svelte:element>',
    ];
    for (const screen of screens) {
      expect(rawColours(screen, "markup")).toEqual(["white"]);
    }
  });

  it("ignores prose that holds a colour name and a quote", () => {
    expect(rawColours("<p>l'orange est là, c'est \"white\" fini</p>", "markup")).toEqual([]);
    expect(rawColours('<p>a = "white", voir #445 et rgb(</p>', "markup")).toEqual([]);
  });

  it("finds a native tag given to svelte:element", () => {
    expect(nativeTags('<svelte:element this="div"></svelte:element>')).toEqual(["div"]);
    expect(nativeTags("<svelte:element this={tag}></svelte:element>")).toEqual(["svelte:element"]);
    expect(nativeTags('<svelte:element this={busy ? "div" : "span"}></svelte:element>')).toEqual([
      "svelte:element",
    ]);
  });

  it("finds a native tag and a style block when they are there", () => {
    expect(
      nativeTags('<script>let a = "<div>";</script><Stack><div></div><style></style></Stack>'),
    ).toEqual(["div", "style"]);
  });
});
