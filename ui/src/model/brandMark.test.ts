import { describe, expect, it } from "vitest";
import antigravityMark from "../fixture/brands/antigravity.svg?raw";
import codexMark from "../fixture/brands/codex.svg?raw";
import grokMark from "../fixture/brands/grok.svg?raw";
import claudeFixtureMark from "../fixture/claude-mark.svg?raw";
import { brandMarkOf, isBrandMark, maxBrandMarkLength } from "./brandMark";
import type { UIBundle } from "./contributions";

const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">`;
const discord = `${open}<path d="M20.317 4.3698a19.79 19.79 0 00-4.885-1.515L8.02 15.3312z" fill="#5865f2"/></svg>`;

function markOfLength(length: number): string {
  const head = `${open}<path d="M0 0`;
  const tail = `" fill="#000"/></svg>`;
  const room = length - head.length - tail.length;
  const segments = "L1 1".repeat(Math.floor(room / 4));
  return `${head}${segments}${" ".repeat(room - segments.length)}${tail}`;
}

function gradientMark(gradient: string, stop = `<stop offset="0" stop-color="#000"/>`): string {
  return `${open}<defs><linearGradient ${gradient}>${stop}</linearGradient></defs><path d="M0 0" fill="#000"/></svg>`;
}

function stopMark(stop: string): string {
  return `${open}<defs><linearGradient id="g"><stop offset="0" ${stop}/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`;
}

const loadingValues = ["url(https://example.com/x.svg)", "javascript:alert(1)"];

function bundleWith(brand: string | undefined, icons: Record<string, string>): UIBundle {
  return {
    kind: "discord",
    declaration: {
      ...(brand === undefined ? {} : { brand }),
      rail: [],
      views: [],
      settings: [],
      panels: [],
      menus: [],
      palette: [],
      status: [],
      notices: [],
      widgets: [],
    },
    icons,
  };
}

describe("isBrandMark", () => {
  it("accepts a plain mark, with its xml prolog and its trailing newline", () => {
    expect(isBrandMark(discord)).toBe(true);
    expect(isBrandMark(`<?xml version="1.0"?>\n${discord}\n`)).toBe(true);
  });

  it("accepts a textual title as first child, and the claude fixture with its title", () => {
    const titled = `${open}<title>Discord</title><path d="M0 0" fill="#000"/></svg>`;
    expect(isBrandMark(titled)).toBe(true);
    expect(isBrandMark(claudeFixtureMark)).toBe(true);
  });

  it("refuses a title with an attribute, an empty one, or one not first", () => {
    const titles = [
      `${open}<title lang="fr">Discord</title><path d="M0 0" fill="#000"/></svg>`,
      `${open}<title>Discord</title foo="x"><path d="M0 0" fill="#000"/></svg>`,
      `${open}<title></title><path d="M0 0" fill="#000"/></svg>`,
      `${open}<title> </title><path d="M0 0" fill="#000"/></svg>`,
      `${open}<title>Discord<b>x</b></title><path d="M0 0" fill="#000"/></svg>`,
      `${open}<path d="M0 0" fill="#000"/><title>Discord</title></svg>`,
      `${open}<title>Discord</title></svg>`,
      `${open}<title>Discord</title><title>Discord</title><path d="M0 0" fill="#000"/></svg>`,
    ];
    for (const svg of titles) {
      expect(isBrandMark(svg), svg).toBe(false);
    }
  });

  it("accepts several paths of the same mark", () => {
    expect(
      isBrandMark(
        `${open}<path d="M0 0h24v24H0z" fill="#000"/><path d="M1 1L5 5" fill="#fff"/></svg>`,
      ),
    ).toBe(true);
  });

  it("refuses what runs, loads or links", () => {
    const hostile = [
      `${open}<script>alert(1)</script></svg>`,
      `${open}<path d="M0 0" fill="#000" onclick="x()"/></svg>`,
      `${open.replace(">", ' onload="x()">')}<path d="M0 0" fill="#000"/></svg>`,
      `${open}<path d="M0 0" fill="#000" href="https://example.com/x.svg"/></svg>`,
      `${open}<path d="M0 0" fill="#000" style="fill:red"/></svg>`,
      `${open}<path d="M0 0" fill="url(#a)"/></svg>`,
      `${open}<path d="M0 0" fill="#000" stroke="#000"/></svg>`,
      `${open}<path d="M0 0 javascript:alert(1)" fill="#000"/></svg>`,
      `${open}<a href="https://example.com"><path d="M0 0" fill="#000"/></a></svg>`,
    ];
    for (const svg of hostile) {
      expect(isBrandMark(svg), svg).toBe(false);
    }
  });

  it("refuses what is not a path of a colour, or not a shape at all", () => {
    const broken = [
      `${open}<g><path d="M0 0" fill="#000"/></g></svg>`,
      `${open}<path d="M0 0"/></svg>`,
      `${open}<path fill="#000"/></svg>`,
      `${open}<path d="M0 0" fill="red"/></svg>`,
      `${open}<path d="M0 0" fill="#000"></path></svg>`,
      `${open}</svg>`,
      `<svg xmlns="http://evil.example" viewBox="0 0 24 24"><path d="M0 0" fill="#000"/></svg>`,
      `<svg viewBox="0 0 24 24"><path d="M0 0" fill="#000"/></svg>`,
      `${discord}trailing`,
      `${open}<path d="M0 0" fill="#000"/>`,
    ];
    for (const svg of broken) {
      expect(isBrandMark(svg), svg).toBe(false);
    }
  });

  it("refuses a path that repeats an attribute", () => {
    expect(isBrandMark(`${open}<path d="M0 0" d="M1 1" fill="#000"/></svg>`)).toBe(false);
  });

  it("refuses a mark whose closing root is missing, even followed by spaces", () => {
    expect(isBrandMark(`${open}<path d="M0 0" fill="#000"/>   `)).toBe(false);
    expect(isBrandMark(`${open}<path d="M0 0" fill="#000"/>abcdef`)).toBe(false);
  });

  it("accepts a mark of exactly the size limit", () => {
    const mark = markOfLength(maxBrandMarkLength);
    expect(mark).toHaveLength(maxBrandMarkLength);
    expect(isBrandMark(mark)).toBe(true);
  });

  it("refuses a well-formed mark one character over the size limit", () => {
    const mark = markOfLength(maxBrandMarkLength + 1);
    expect(mark).toHaveLength(maxBrandMarkLength + 1);
    expect(isBrandMark(mark)).toBe(false);
  });

  it("accepts the codex, grok and antigravity marks of the fixture", () => {
    expect(isBrandMark(codexMark)).toBe(true);
    expect(isBrandMark(grokMark)).toBe(true);
    expect(isBrandMark(antigravityMark)).toBe(true);
  });

  it("accepts a fill rule and a clip rule on a path", () => {
    expect(
      isBrandMark(
        `${open}<path d="M0 0" fill="#000" fill-rule="nonzero" clip-rule="evenodd"/></svg>`,
      ),
    ).toBe(true);
  });

  it("accepts a gradient defined in the mark, with its stops and its geometry", () => {
    const linear = `${open}<defs><linearGradient id="g" x1="0" y1="0" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset=".5" stop-color="#4285f4" stop-opacity="0.5"/><stop offset="1" stop-color="#ea4335"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`;
    const radial = `${open}<defs><radialGradient id="r" cx="12" cy="12" r="12" fx="6" fy="6" gradientTransform="matrix(1 0 0 1 0 0)"><stop offset="0" stop-color="#000"/></radialGradient></defs><path d="M0 0" fill="url(#r)"/></svg>`;
    expect(isBrandMark(linear)).toBe(true);
    expect(isBrandMark(radial)).toBe(true);
  });

  it("refuses a paint that loads a gradient from elsewhere or from an absent id", () => {
    const paints = [
      `${open}<path d="M0 0" fill="url(https://example.com/g.svg#a)"/></svg>`,
      `${open}<path d="M0 0" fill="url(#absent)"/></svg>`,
      `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs><path d="M0 0" fill="url(#other)"/></svg>`,
    ];
    for (const svg of paints) {
      expect(isBrandMark(svg), svg).toBe(false);
    }
  });

  it("refuses a fill rule outside evenodd and nonzero", () => {
    expect(isBrandMark(`${open}<path d="M0 0" fill="#000" fill-rule="inherit"/></svg>`)).toBe(
      false,
    );
    expect(isBrandMark(`${open}<path d="M0 0" fill="#000" clip-rule="auto"/></svg>`)).toBe(false);
  });

  it("refuses what runs, loads or links inside a gradient or a defs", () => {
    const hostile = [
      `${open}<defs><linearGradient id="g" href="#h"><stop offset="0" stop-color="#000"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><linearGradient id="g" xlink:href="#h"><stop offset="0" stop-color="#000"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000" style="stop-color:red"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000" onload="x()"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/><script>1</script></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><foreignObject><path d="M0 0" fill="#000"/></foreignObject></defs><path d="M0 0" fill="#000"/></svg>`,
      `${open}<defs><linearGradient id="g" gradientUnits="other"><stop offset="0" stop-color="#000"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><path d="M0 0" fill="#000"/></defs><path d="M0 0" fill="#000"/></svg>`,
      `${open}<linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient><path d="M0 0" fill="#000"/></svg>`,
      `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"></stop></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><linearGradient id="g"><g><stop offset="0" stop-color="#000"/></g></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
    ];
    for (const svg of hostile) {
      expect(isBrandMark(svg), svg).toBe(false);
    }
  });

  it("refuses a stop offset, colour or opacity that loads, runs or leaves its grammar", () => {
    for (const value of [...loadingValues, "url(x)", "0;alert(1)", "0(1)"]) {
      expect(
        isBrandMark(gradientMark(`id="g"`, `<stop offset="${value}" stop-color="#000"/>`)),
        value,
      ).toBe(false);
    }
    for (const value of [...loadingValues, "#000;alert(1)", "#000(1)"]) {
      expect(isBrandMark(stopMark(`stop-color="${value}"`)), value).toBe(false);
    }
    for (const value of [...loadingValues, "0.5;alert(1)", "0.5(1)"]) {
      expect(isBrandMark(stopMark(`stop-color="#000" stop-opacity="${value}"`)), value).toBe(false);
    }
  });

  it("refuses a gradient coordinate, transform or id that loads, runs or leaves its grammar", () => {
    for (const name of ["x1", "y1", "x2", "y2", "cx", "cy", "r", "fx", "fy"]) {
      for (const value of [...loadingValues, "0;alert(1)", "0(1)"]) {
        expect(isBrandMark(gradientMark(`id="g" ${name}="${value}"`)), `${name}=${value}`).toBe(
          false,
        );
      }
    }
    for (const value of [...loadingValues, "matrix(1 0 0 1 0 0);alert(1)"]) {
      expect(isBrandMark(gradientMark(`id="g" gradientTransform="${value}"`)), value).toBe(false);
    }
    for (const id of [...loadingValues, "a(b)", "a;b"]) {
      expect(isBrandMark(gradientMark(`id="${id}"`)), id).toBe(false);
    }
  });

  it("refuses a defs that carries a style or a script handler", () => {
    for (const attribute of [`style="fill:red"`, `onload="x()"`]) {
      const svg = `${open}<defs ${attribute}><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`;
      expect(isBrandMark(svg), attribute).toBe(false);
    }
  });

  it("refuses a defs nested in a defs or in a gradient, and a stop outside a gradient", () => {
    const misplaced = [
      `${open}<defs><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<defs><linearGradient id="g"><defs></defs><stop offset="0" stop-color="#000"/></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      `${open}<stop offset="0" stop-color="#000"/><path d="M0 0" fill="#000"/></svg>`,
      `${open}<defs><stop offset="0" stop-color="#000"/></defs><path d="M0 0" fill="#000"/></svg>`,
    ];
    for (const svg of misplaced) {
      expect(isBrandMark(svg), svg).toBe(false);
    }
  });

  it("refuses a closing tag that does not match the open element, or that never comes", () => {
    expect(
      isBrandMark(
        `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></defs></linearGradient><path d="M0 0" fill="url(#g)"/></svg>`,
      ),
    ).toBe(false);
    expect(
      isBrandMark(
        `${open}<path d="M0 0" fill="#000"/><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></svg>`,
      ),
    ).toBe(false);
  });

  it("refuses a viewBox that is not a list of numbers", () => {
    for (const value of ["javascript:alert(1)", "0 0 24 24;alert(1)", "0 0 24 24(1)"]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${value}"><path d="M0 0" fill="#000"/></svg>`;
      expect(isBrandMark(svg), value).toBe(false);
    }
  });

  it("refuses a closing tag that carries attributes", () => {
    expect(
      isBrandMark(
        `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs x="1"><path d="M0 0" fill="url(#g)"/></svg>`,
      ),
    ).toBe(false);
  });

  it("refuses a path or a stop that is not self-closing", () => {
    expect(isBrandMark(`${open}<path d="M0 0" fill="#000"></svg>`)).toBe(false);
    expect(
      isBrandMark(
        `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"></linearGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      ),
    ).toBe(false);
  });

  it("refuses two gradients that share an id in the same mark", () => {
    expect(
      isBrandMark(
        `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="#fff"/></radialGradient></defs><path d="M0 0" fill="url(#g)"/></svg>`,
      ),
    ).toBe(false);
  });
});

describe("brandMarkOf", () => {
  it("returns the mark a plugin declares among its icons", () => {
    expect(brandMarkOf([bundleWith("brand.svg", { "brand.svg": discord })], "discord")).toBe(
      discord,
    );
  });

  it("returns nothing for an unknown kind, an absent brand, a missing file or an unsafe file", () => {
    expect(brandMarkOf([bundleWith("brand.svg", { "brand.svg": discord })], "telegram")).toBeNull();
    expect(brandMarkOf([bundleWith(undefined, { "brand.svg": discord })], "discord")).toBeNull();
    expect(brandMarkOf([bundleWith("", { "brand.svg": discord })], "discord")).toBeNull();
    expect(brandMarkOf([bundleWith("brand.svg", {})], "discord")).toBeNull();
    expect(
      brandMarkOf(
        [bundleWith("brand.svg", { "brand.svg": `${open}<script>1</script></svg>` })],
        "discord",
      ),
    ).toBeNull();
  });

  it("renders the claude mark the fixture declares", () => {
    const claude = {
      ...bundleWith("claude.svg", { "claude.svg": claudeFixtureMark }),
      kind: "claude",
    };
    expect(brandMarkOf([claude], "claude")).toBe(claudeFixtureMark);
  });

  it("does not resolve inherited object properties as icons", () => {
    expect(brandMarkOf([bundleWith("constructor", {})], "discord")).toBeNull();
    expect(brandMarkOf([bundleWith("toString", {})], "discord")).toBeNull();
  });
});
