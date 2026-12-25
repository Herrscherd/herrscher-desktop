import { declarationsOf } from "./themeCss";

type Rgb = [number, number, number];
type Rgba = [...Rgb, number];

const root = declarationsOf(":root");
export type Theme = "light" | "dark";

const themedPair = /^light-dark\((#[\da-f]+|rgba\([^)]*\)), (#[\da-f]+|rgba\([^)]*\))\)$/;
const rgbaColor = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/;
const shortHex = /^#([\da-f])([\da-f])([\da-f])$/;
const longHex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/;

const page: Record<Theme, Rgb> = { light: [255, 255, 255], dark: [0, 0, 0] };

function colorIn(theme: Theme, token: string): Rgba {
  const value = root[token] ?? "";
  const pair = themedPair.exec(value);
  const color = (theme === "light" ? pair?.[1] : pair?.[2]) ?? value;
  const rgba = rgbaColor.exec(color);
  if (rgba !== null) {
    const [red = 0, green = 0, blue = 0, alpha = 0] = rgba.slice(1).map(Number);
    return [red, green, blue, alpha];
  }
  const hex = longHex.exec(color) ?? shortHex.exec(color);
  if (hex === null) {
    throw new Error(`token ${token} has no ${theme} color this check can read`);
  }
  const [red = 0, green = 0, blue = 0] = hex
    .slice(1)
    .map((part) => Number.parseInt(part.padStart(2, part), 16));
  return [red, green, blue, 1];
}

function stacked(theme: Theme, layers: readonly string[]): Rgb {
  return layers
    .map((layer) => colorIn(theme, layer))
    .reduce<Rgb>(
      ([red, green, blue], [overRed, overGreen, overBlue, alpha]) => [
        red * (1 - alpha) + overRed * alpha,
        green * (1 - alpha) + overGreen * alpha,
        blue * (1 - alpha) + overBlue * alpha,
      ],
      page[theme],
    );
}

function linear(channel: number): number {
  const share = channel / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
}

function luminance([red, green, blue]: Rgb): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

export function contrastIn(theme: Theme, text: string, layers: readonly string[]): number {
  const [light, dark] = [luminance(stacked(theme, [text])), luminance(stacked(theme, layers))].sort(
    (first, second) => second - first,
  );
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

export function lightContrast(text: string, layers: readonly string[]): number {
  return contrastIn("light", text, layers);
}
