export function svgDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

const paintColour = /(?:fill|stop-color)="#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})"/g;
const greySpread = 4;
const middleGrey = 127;

function channelsOf(hex: string): number[] {
  const digits = hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g);
  return (digits ?? []).map((pair) => Number.parseInt(pair, 16));
}

function isGrey(hex: string): boolean {
  const channels = channelsOf(hex);
  return Math.max(...channels) - Math.min(...channels) <= greySpread;
}

function coloursOf(svg: string): Set<string> {
  return new Set([...svg.matchAll(paintColour)].map(([, hex = ""]) => hex.toLowerCase()));
}

export function inkColour(svg: string): string {
  const [own = ""] = coloursOf(svg);
  const [level = 0] = channelsOf(own);
  return level > middleGrey ? `light-dark(var(--fg), #${own})` : `light-dark(#${own}, var(--fg))`;
}

export function markColour(svg: string): string | null {
  if (isInkMark(svg)) {
    return inkColour(svg);
  }
  const [first] = coloursOf(svg);
  return first === undefined ? null : `#${first}`;
}

export function isInkMark(svg: string): boolean {
  const colours = coloursOf(svg);
  const [only] = colours;
  return colours.size === 1 && only !== undefined && isGrey(only);
}
