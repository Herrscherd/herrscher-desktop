import type { BoxMeasure } from "./boxes.ts";

export function measureBoxElements(): Record<string, BoxMeasure> {
  const isEllipsized = (element: Element) =>
    element instanceof HTMLElement &&
    element.scrollWidth > element.clientWidth + 0.5 &&
    getComputedStyle(element).textOverflow === "ellipsis";
  const isClippedChoice = (element: Element) => {
    if (!(element instanceof HTMLSelectElement)) {
      return false;
    }
    const style = getComputedStyle(element);
    const pen = document.createElement("canvas").getContext("2d");
    if (pen === null) {
      return false;
    }
    pen.font = style.font;
    const room =
      element.clientWidth -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight);
    return pen.measureText(element.selectedOptions[0]?.label ?? "").width > room + 0.5;
  };
  const isWrapped = (element: Element) =>
    [...element.childNodes].some((node) => {
      if (node.nodeType !== Node.TEXT_NODE || (node.textContent ?? "").trim() === "") {
        return false;
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      const lines = [...range.getClientRects()].filter((rect) => rect.width > 0);
      const first = lines[0];
      return first !== undefined && lines.some((line) => line.top >= first.bottom - 1);
    });
  const measures: Record<string, BoxMeasure> = {};
  for (const element of document.querySelectorAll<HTMLElement>("[data-fid]")) {
    const fid = element.dataset.fid ?? "";
    const rect = element.getBoundingClientRect();
    const content = [element, ...element.querySelectorAll("*")];
    const known = measures[fid];
    measures[fid] = {
      rect: {
        left: Math.min(rect.left, known?.rect?.left ?? rect.left),
        top: Math.min(rect.top, known?.rect?.top ?? rect.top),
        right: Math.max(rect.right, known?.rect?.right ?? rect.right),
        bottom: Math.max(rect.bottom, known?.rect?.bottom ?? rect.bottom),
      },
      truncated:
        known?.truncated === true ||
        content.some((part) => isEllipsized(part) || isClippedChoice(part)),
      wrapped: known?.wrapped === true || content.some(isWrapped),
    };
  }
  return measures;
}
