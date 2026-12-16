import type { UIBundle } from "./contributions";

export const maxBrandMarkLength = 16384;

const svgNamespace = "http://www.w3.org/2000/svg";
const closingRoot = "</svg>";
const prologPattern = /^<\?xml\s[^<>]*\?>\s*/;
const rootOpeningPattern = /^<svg((?:\s+[a-zA-Z]+="[^"<>&]*")*)\s*>/;
const attributePattern = /([a-zA-Z][\w-]*)="([^"<>&]*)"/g;
const titlePattern = /^<title>([^<>&]+)<\/title>/;
const tagPattern = /\s*<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z][\w-]*="[^"<>&]*")*)\s*(\/?)>/y;
const pathDataPattern = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+-]+$/;
const viewBoxPattern = /^[0-9.\s-]+$/;
const colourPattern = /^#[0-9a-fA-F]{3,8}$/;
const paintPattern = /^(?:#[0-9a-fA-F]{3,8}|url\(#[a-zA-Z][\w-]*\))$/;
const localPaintPattern = /^url\(#([a-zA-Z][\w-]*)\)$/;
const idPattern = /^[a-zA-Z][\w-]*$/;
const numberPattern = /^-?(?:\d+\.?\d*|\.\d+)%?$/;
const transformPattern = /^[a-zA-Z0-9.,()\s+-]*$/;
const fillRuleValues = ["evenodd", "nonzero"] as const;
const gradientUnitValues = ["userSpaceOnUse", "objectBoundingBox"] as const;
const gradientNames = ["linearGradient", "radialGradient"] as const;

type AttributeRule = RegExp | readonly string[];

const rootRules: Record<string, AttributeRule> = {
  xmlns: [svgNamespace],
  viewBox: viewBoxPattern,
};
const pathRules: Record<string, AttributeRule> = {
  d: pathDataPattern,
  fill: paintPattern,
  "fill-rule": fillRuleValues,
  "clip-rule": fillRuleValues,
};
const gradientRules: Record<string, AttributeRule> = {
  id: idPattern,
  x1: numberPattern,
  y1: numberPattern,
  x2: numberPattern,
  y2: numberPattern,
  cx: numberPattern,
  cy: numberPattern,
  r: numberPattern,
  fx: numberPattern,
  fy: numberPattern,
  gradientUnits: gradientUnitValues,
  gradientTransform: transformPattern,
};
const stopRules: Record<string, AttributeRule> = {
  offset: numberPattern,
  "stop-color": colourPattern,
  "stop-opacity": numberPattern,
};

interface MarkScan {
  open: string[];
  gradients: Set<string>;
  fills: string[];
}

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
  return (
    content !== null &&
    attributesOf(opening[1] ?? "", rootRules, ["xmlns", "viewBox"]) !== null &&
    bodyValid(content)
  );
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

function bodyValid(body: string): boolean {
  const elements = body.trim();
  const scan: MarkScan = { open: [], gradients: new Set(), fills: [] };
  let position = 0;
  while (position < elements.length) {
    tagPattern.lastIndex = position;
    const tag = tagPattern.exec(elements);
    if (tag === null || !tagValid(scan, tag)) {
      return false;
    }
    position = tagPattern.lastIndex;
  }
  return (
    scan.open.length === 0 &&
    scan.fills.length > 0 &&
    scan.fills.every((fill) => paintResolves(fill, scan.gradients))
  );
}

function tagValid(scan: MarkScan, tag: RegExpExecArray): boolean {
  const [, closing = "", name = "", attributes = "", selfClosing = ""] = tag;
  if (closing !== "") {
    return selfClosing === "" && attributes === "" && scan.open.pop() === name;
  }
  const parent = scan.open.at(-1) ?? "svg";
  switch (name) {
    case "path":
      return parent === "svg" && selfClosing !== "" && addPath(scan, attributes);
    case "defs":
      return parent === "svg" && attributes === "" && opens(scan, name, selfClosing);
    case "linearGradient":
    case "radialGradient":
      return parent === "defs" && addGradient(scan, name, attributes, selfClosing);
    case "stop":
      return (
        isGradient(parent) &&
        selfClosing !== "" &&
        attributesOf(attributes, stopRules, ["offset", "stop-color"]) !== null
      );
    default:
      return false;
  }
}

function addPath(scan: MarkScan, attributes: string): boolean {
  const path = attributesOf(attributes, pathRules, ["d", "fill"]);
  if (path === null) {
    return false;
  }
  scan.fills.push(path.get("fill") ?? "");
  return true;
}

function addGradient(
  scan: MarkScan,
  name: string,
  attributes: string,
  selfClosing: string,
): boolean {
  const gradient = attributesOf(attributes, gradientRules, ["id"]);
  const id = gradient?.get("id") ?? "";
  if (gradient === null || scan.gradients.has(id)) {
    return false;
  }
  scan.gradients.add(id);
  return opens(scan, name, selfClosing);
}

function opens(scan: MarkScan, name: string, selfClosing: string): boolean {
  if (selfClosing === "") {
    scan.open.push(name);
  }
  return true;
}

function isGradient(name: string): boolean {
  return (gradientNames as readonly string[]).includes(name);
}

function paintResolves(fill: string, gradients: ReadonlySet<string>): boolean {
  const reference = localPaintPattern.exec(fill);
  return reference === null || gradients.has(reference[1] ?? "");
}

function attributesOf(
  attributes: string,
  rules: Record<string, AttributeRule>,
  required: readonly string[],
): Map<string, string> | null {
  const ruleOf = new Map(Object.entries(rules));
  const seen = new Map<string, string>();
  for (const [, name = "", value = ""] of attributes.matchAll(attributePattern)) {
    const rule = ruleOf.get(name);
    if (rule === undefined || seen.has(name) || !valueAllowed(rule, value)) {
      return null;
    }
    seen.set(name, value);
  }
  return required.every((name) => seen.has(name)) ? seen : null;
}

function valueAllowed(rule: AttributeRule, value: string): boolean {
  return rule instanceof RegExp ? rule.test(value) : rule.includes(value);
}
