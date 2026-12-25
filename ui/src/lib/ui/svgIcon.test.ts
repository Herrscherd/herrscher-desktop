import { describe, expect, it } from "vitest";
import { isInkMark, markColour, svgDataUrl } from "./svgIcon";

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

describe("isInkMark", () => {
  const mark = (...fills: string[]) =>
    `<svg>${fills.map((fill) => `<path fill="${fill}"/>`).join("")}</svg>`;

  it("recognises a mark drawn in one grey, which vanishes on a background of its shade", () => {
    expect(isInkMark(mark("#ffffff", "#FFFFFF"))).toBe(true);
    expect(isInkMark(mark("#111"))).toBe(true);
  });

  it("leaves a coloured or a multi-tone mark as it is", () => {
    expect(isInkMark(mark("#d97757"))).toBe(false);
    expect(isInkMark(mark("#ffffff", "#000000"))).toBe(false);
    expect(isInkMark("<svg/>")).toBe(false);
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
