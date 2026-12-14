export const maxPluginSvgLength = 16384;

const allowedTags = new Set([
  "svg",
  "g",
  "path",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "rect",
]);

const allowedAttributes = new Set([
  "xmlns",
  "viewbox",
  "width",
  "height",
  "d",
  "fill",
  "fill-rule",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "clip-rule",
  "opacity",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "points",
  "transform",
]);

const tagPattern =
  /<(\/?)([a-z][a-z0-9]*)((?:\s+[a-z][a-z0-9:-]*\s*=\s*(?:"[^"<>&]*"|'[^'<>&]*'))*)\s*(\/?)>/iy;
const attributePattern = /([a-z][a-z0-9:-]*)\s*=\s*("[^"]*"|'[^']*')/gi;
const forbiddenValuePattern = /url\s*\(|javascript|expression\s*\(/i;
const prologPattern = /^<\?xml\s[^<>]*\?>\s*/;

export function isIconFileSize(size: number): boolean {
  return size <= maxPluginSvgLength;
}

export function isPlainSvg(svg: string): boolean {
  const body = svg.trim().replace(prologPattern, "");
  if (body.length === 0 || body.length > maxPluginSvgLength) {
    return false;
  }
  return isPlainMarkup(body);
}

function isPlainMarkup(body: string): boolean {
  const openTags: string[] = [];
  let position = 0;
  let rootSeen = false;
  let rootClosed = false;
  while (position < body.length) {
    if (/\s/.test(body[position] ?? "")) {
      position += 1;
      continue;
    }
    if (rootClosed) {
      return false;
    }
    tagPattern.lastIndex = position;
    const match = tagPattern.exec(body);
    if (match === null) {
      return false;
    }
    const [whole, closing = "", rawName = "", attributes = "", selfClosing = ""] = match;
    const name = rawName.toLowerCase();
    if (
      !allowedTags.has(name) ||
      !attributesAllowed(attributes) ||
      (closing !== "" && selfClosing !== "")
    ) {
      return false;
    }
    if (!rootSeen && (name !== "svg" || closing !== "")) {
      return false;
    }
    rootSeen = true;
    if (closing !== "") {
      if (openTags.pop() !== name) {
        return false;
      }
    } else if (selfClosing === "") {
      openTags.push(name);
    }
    if (openTags.length === 0) {
      rootClosed = true;
    }
    position += whole.length;
  }
  return rootSeen && openTags.length === 0;
}

function attributesAllowed(attributes: string): boolean {
  for (const [, name = "", value = ""] of attributes.matchAll(attributePattern)) {
    if (!allowedAttributes.has(name.toLowerCase()) || forbiddenValuePattern.test(value)) {
      return false;
    }
  }
  return true;
}
