import type { UIBundle } from "./contributions";

export const maxBrandMarkLength = 16384;

const svgNamespace = "http://www.w3.org/2000/svg";
const closingRoot = "</svg>";
const prologPattern = /^<\?xml\s[^<>]*\?>\s*/;
const rootOpeningPattern = /^<svg((?:\s+[a-zA-Z]+="[^"<>&]*")*)\s*>/;
const attributePattern = /([a-zA-Z]+)="([^"<>&]*)"/g;
const titlePattern = /^<[a-zA-Z]+(?:\s[^<>]*)?>([^<>&]+)<\/[a-zA-Z]+>/;
const pathElementPattern = /\s*<path((?:\s+[a-zA-Z]+="[^"<>&]*")+)\s*\/>/y;
const pathDataPattern = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+-]+$/;
const viewBoxPattern = /^[0-9.\s-]+$/;
const colourPattern = /^#[0-9a-fA-F]{3,8}$/;

export function isBrandMark(svg: string): boolean {
  if (svg.length > maxBrandMarkLength) {
    return false;
  }
  const mark = svg.trim().replace(prologPattern, "");
  if (!mark.endsWith(closingRoot)) {
    return false;
  }
  const opening = rootOpeningPattern.exec(mark);
  if (opening === null) {
    return false;
  }
  const content = withoutTitle(mark.slice(opening[0].length, mark.length - closingRoot.length));
  return content !== null && rootAttributesValid(opening[1] ?? "") && pathsValid(content);
}

function withoutTitle(body: string): string | null {
  const elements = body.trim();
  const title = titlePattern.exec(elements);
  if (title === null) {
    return body;
  }
  if ((title[1] ?? "").trim() === "") {
    return null;
  }
  return elements.slice(title[0].length);
}

export function brandMarkOf(bundles: UIBundle[], kind: string): string | null {
  const bundle = bundles.find((item) => item.kind === kind);
  const name = bundle?.declaration.brand ?? "";
  if (bundle === undefined || name === "") {
    return null;
  }
  const svg = new Map(Object.entries(bundle.icons)).get(name);
  return svg !== undefined && isBrandMark(svg) ? svg : null;
}

function rootAttributesValid(attributes: string): boolean {
  const seen = namedAttributes(attributes, ["xmlns", "viewBox"]);
  return (
    seen !== null &&
    seen.get("xmlns") === svgNamespace &&
    viewBoxPattern.test(seen.get("viewBox") ?? "")
  );
}

function pathsValid(body: string): boolean {
  const elements = body.trim();
  let position = 0;
  let paths = 0;
  while (position < elements.length) {
    pathElementPattern.lastIndex = position;
    const element = pathElementPattern.exec(elements);
    if (element === null || !pathAttributesValid(element[1] ?? "")) {
      return false;
    }
    position = pathElementPattern.lastIndex;
    paths += 1;
  }
  return paths > 0;
}

function pathAttributesValid(attributes: string): boolean {
  const seen = namedAttributes(attributes, ["d", "fill"]);
  return (
    seen !== null &&
    pathDataPattern.test(seen.get("d") ?? "") &&
    colourPattern.test(seen.get("fill") ?? "")
  );
}

function namedAttributes(
  attributes: string,
  allowed: readonly string[],
): Map<string, string> | null {
  const seen = new Map<string, string>();
  for (const [, name = "", value = ""] of attributes.matchAll(attributePattern)) {
    if (!allowed.includes(name) || seen.has(name)) {
      return null;
    }
    seen.set(name, value);
  }
  return seen.size === allowed.length ? seen : null;
}
