import { cssColor } from "./cssProperty";

export function swatchInk(): string {
  return cssColor("--swatch-ink");
}

export function readableInk(color: string): string {
  return color === "" ? "" : `light-dark(color-mix(in srgb, ${color} 45%, black), ${color})`;
}
