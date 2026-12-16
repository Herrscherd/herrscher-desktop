import { describe, expect, it } from "vitest";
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
