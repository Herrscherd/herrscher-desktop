import type { FlagStorage } from "./model/focus";
import { readZoomLevel, type ZoomLevel } from "./model/zoom";

export const zoomWaitMs = 250;

function waitAtMost(work: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  return Promise.race([work.then(() => undefined), limit]).finally(() => clearTimeout(timer));
}

export async function startInterface(
  target: HTMLElement,
  mountInterface: (target: HTMLElement, zoomApplied: Promise<boolean>) => void,
  applyZoom: (level: ZoomLevel) => Promise<boolean>,
  storage: FlagStorage | null,
): Promise<void> {
  const zoomApplied = applyZoom(readZoomLevel(storage));
  await waitAtMost(zoomApplied, zoomWaitMs);
  mountInterface(target, zoomApplied);
}
