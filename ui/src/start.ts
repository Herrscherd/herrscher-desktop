import type { FlagStorage } from "./model/focus";
import { readZoomLevel, type ZoomLevel } from "./model/zoom";

export const zoomWaitMs = 250;

async function waitAtMost(work: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  try {
    await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}

export async function startInterface(
  target: HTMLElement,
  mountInterface: (target: HTMLElement) => void,
  applyZoom: (level: ZoomLevel) => Promise<boolean>,
  storage: FlagStorage | null,
): Promise<void> {
  await waitAtMost(applyZoom(readZoomLevel(storage)), zoomWaitMs);
  mountInterface(target);
}
