export function svgDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

const paintColour = /(?:fill|stop-color)="#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})"/g;
const greySpread = 4;

function channelsOf(hex: string): number[] {
  const digits = hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g);
  return (digits ?? []).map((pair) => Number.parseInt(pair, 16));
}

export interface Ink {
  onLight: string;
  onDark: string;
}

const themeInk = "var(--fg)";
const darkestOnDark = 0xc0;
const lightestOnLight = 0x40;

export function inkOf(svg: string): Ink | null {
  const colours = new Set([...svg.matchAll(paintColour)].map(([, hex = ""]) => hex.toLowerCase()));
  const [only] = colours;
  if (colours.size !== 1 || only === undefined) {
    return null;
  }
  const channels = channelsOf(only);
  const lightest = Math.max(...channels);
  const darkest = Math.min(...channels);
  if (lightest - darkest > greySpread) {
    return null;
  }
  return {
    onLight: lightest <= lightestOnLight ? `#${only}` : themeInk,
    onDark: darkest >= darkestOnDark ? `#${only}` : themeInk,
  };
}
