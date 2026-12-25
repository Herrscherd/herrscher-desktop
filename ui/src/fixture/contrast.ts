import { contrastRatio, type Rgb } from "../model/contrast";
import { declarationsOf } from "./themeCss";

type Rgba = [...Rgb, number];

const root = declarationsOf(":root");
const lightHex = /^light-dark\(#([\da-f]{2})([\da-f]{2})([\da-f]{2}),/;
const lightRgba = /^light-dark\(rgba\((\d+), (\d+), (\d+), ([\d.]+)\),/;

function lightColor(token: string): Rgba {
  const value = root[token] ?? "";
  const hex = lightHex.exec(value);
  if (hex !== null) {
    const [red = 0, green = 0, blue = 0] = hex.slice(1).map((part) => Number.parseInt(part, 16));
    return [red, green, blue, 1];
  }
  const rgba = lightRgba.exec(value);
  if (rgba === null) {
    throw new Error(`token ${token} has no light color this check can read`);
  }
  const [red = 0, green = 0, blue = 0, alpha = 0] = rgba.slice(1).map(Number);
  return [red, green, blue, alpha];
}

function stacked(layers: readonly string[]): Rgb {
  return layers
    .map(lightColor)
    .reduce<Rgb>(
      ([red, green, blue], [overRed, overGreen, overBlue, alpha]) => [
        red * (1 - alpha) + overRed * alpha,
        green * (1 - alpha) + overGreen * alpha,
        blue * (1 - alpha) + overBlue * alpha,
      ],
      [255, 255, 255],
    );
}

export function lightContrast(text: string, layers: readonly string[]): number {
  return contrastRatio(stacked([text]), stacked(layers));
}
