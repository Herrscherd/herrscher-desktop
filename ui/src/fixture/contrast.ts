import { contrastRatio, type Rgb } from "../model/contrast";
import { declarationsOf } from "./themeCss";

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

export function contrastIn(theme: Theme, text: string, layers: readonly string[]): number {
  return contrastRatio(stacked(theme, [text]), stacked(theme, layers));
}

export function lightContrast(text: string, layers: readonly string[]): number {
  return contrastIn("light", text, layers);
}
