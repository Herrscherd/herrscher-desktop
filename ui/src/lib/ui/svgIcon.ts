export function svgDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

const paintColour = /(?:fill|stop-color)="#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})"/g;
const greySpread = 4;
const darkestOnDark = 0xc0;
const lightestOnLight = 0x40;

function channelsOf(hex: string): number[] {
  const digits = hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g);
  return (digits ?? []).map((pair) => Number.parseInt(pair, 16));
}

const themeInk = "var(--fg)";

function coloursOf(svg: string): Set<string> {
  return new Set([...svg.matchAll(paintColour)].map(([, hex = ""]) => hex.toLowerCase()));
}

export function inkOf(svg: string): string | null {
  const colours = coloursOf(svg);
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
  const onLight = lightest <= lightestOnLight ? `#${only}` : themeInk;
  const onDark = darkest >= darkestOnDark ? `#${only}` : themeInk;
  return `light-dark(${onLight}, ${onDark})`;
}

export function markColour(svg: string): string | null {
  const [first] = coloursOf(svg);
  return inkOf(svg) ?? (first === undefined ? null : `#${first}`);
}
