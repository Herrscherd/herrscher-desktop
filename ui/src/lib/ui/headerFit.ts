import { firstFittingLevel } from "./collapseLevel";

const collapsedAttribute = "data-collapsed";
const wrappedAttribute = "data-wrapped";
const priorityAttribute = "data-collapse-at";
const titleAttribute = "data-fit-title";
const deepestLevel = 3;

function clips(element: HTMLElement): boolean {
  return element.scrollWidth > element.clientWidth;
}

function titleClipped(title: HTMLElement): boolean {
  return [title, ...title.querySelectorAll<HTMLElement>("*")].some(clips);
}

function collapseUpTo(header: HTMLElement, level: number): void {
  for (const element of header.querySelectorAll<HTMLElement>(`[${priorityAttribute}]`)) {
    const priority = Number(element.getAttribute(priorityAttribute));
    element.toggleAttribute(collapsedAttribute, priority <= level);
  }
}

export function fitHeader(header: HTMLElement) {
  const layout = () => {
    header.removeAttribute(wrappedAttribute);
    const title = header.querySelector<HTMLElement>(`[${titleAttribute}]`);
    const level = firstFittingLevel(deepestLevel, (candidate) => {
      collapseUpTo(header, candidate);
      return title === null || !titleClipped(title);
    });
    collapseUpTo(header, level);
    header.toggleAttribute(wrappedAttribute, clips(header));
  };
  const resizeObserver = new ResizeObserver(layout);
  const mutationObserver = new MutationObserver(layout);
  resizeObserver.observe(header);
  mutationObserver.observe(header, { childList: true, subtree: true, characterData: true });
  void document.fonts.ready.then(layout);
  layout();
  return {
    destroy() {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    },
  };
}
