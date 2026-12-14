import { describe, expect, it } from "vitest";
import { svgDataUrl } from "./svgIcon";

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
