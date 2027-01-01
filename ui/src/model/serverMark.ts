import { isBrandMark } from "./brandMark";
import { isPlainSvg } from "./svgPlain";

export function isServerMark(svg: string): boolean {
  return svg !== "" && (isPlainSvg(svg) || isBrandMark(svg));
}
