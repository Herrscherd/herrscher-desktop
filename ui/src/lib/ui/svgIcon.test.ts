import { describe, expect, it } from "vitest";
import { inkOf, markColour, svgDataUrl } from "./svgIcon";

function decode(url: string): string {
  const encoded = url.slice(url.indexOf(",") + 1);
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

describe("svgDataUrl", () => {
  it("encodes an SVG as an image data URL", () => {
    expect(svgDataUrl("<svg/>").startsWith("data:image/svg+xml;base64,")).toBe(true);
  });

  it("carries the markup back intact, accents included", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text>Réglages ✓</text></svg>';
    expect(decode(svgDataUrl(svg))).toBe(svg);
  });
});

describe("inkOf", () => {
  const mark = (...fills: string[]) =>
    `<svg>${fills.map((fill) => `<path fill="${fill}"/>`).join("")}</svg>`;

  it("keeps the grey of a mark on the background where it reads", () => {
    expect(inkOf(mark("#edecec", "#EDECEC"))).toBe("light-dark(var(--fg), #edecec)");
    expect(inkOf(mark("#111"))).toBe("light-dark(#111, var(--fg))");
  });

  it("gives a mid grey, too faint on both backgrounds, the ink of the text", () => {
    expect(inkOf(mark("#808080"))).toBe("light-dark(var(--fg), var(--fg))");
  });

  it("leaves a coloured or a multi-tone mark as it is", () => {
    expect(inkOf(mark("#d97757"))).toBeNull();
    expect(inkOf(mark("#ffffff", "#000000"))).toBeNull();
    expect(inkOf("<svg/>")).toBeNull();
  });
});

describe("markColour", () => {
  it("gives the first colour of a coloured mark, and keeps an ink one readable on both themes", () => {
    expect(markColour('<svg><path fill="#D97757"/><path fill="#111111"/></svg>')).toBe("#d97757");
    expect(markColour('<svg><path fill="#ffffff"/></svg>')).toBe("light-dark(var(--fg), #ffffff)");
    expect(markColour('<svg><path fill="#111111"/></svg>')).toBe("light-dark(#111111, var(--fg))");
    expect(markColour("<svg/>")).toBeNull();
  });
});
