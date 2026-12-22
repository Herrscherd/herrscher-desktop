import { declarationsOf } from "./themeCss";

type Rgb = [number, number, number];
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

function linear(channel: number): number {
  const share = channel / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
}

function luminance([red, green, blue]: Rgb): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

export function lightContrast(text: string, layers: readonly string[]): number {
  const [light, dark] = [luminance(stacked([text])), luminance(stacked(layers))].sort(
    (first, second) => second - first,
  );
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}
