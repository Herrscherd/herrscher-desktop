import type { BoxMeasure } from "./boxes.ts";

export function measureBoxElements(): Record<string, BoxMeasure> {
  const isEllipsized = (element: Element) =>
    element instanceof HTMLElement &&
    element.scrollWidth > element.clientWidth + 0.5 &&
    getComputedStyle(element).textOverflow === "ellipsis";
  return Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>("[data-fid]")].map((element) => {
      const rect = element.getBoundingClientRect();
      return [
        element.dataset.fid ?? "",
        {
          rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
          truncated: [element, ...element.querySelectorAll("*")].some(isEllipsized),
        },
      ];
    }),
  );
}
