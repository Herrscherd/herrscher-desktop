import type { FlagStorage } from "./model/focus";
import { readZoomLevel, type ZoomLevel } from "./model/zoom";

export const zoomWaitMs = 250;

async function waitAtMost<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}

export async function startInterface(
  target: HTMLElement,
  mountInterface: (target: HTMLElement, zoomRefused: boolean) => void,
  applyZoom: (level: ZoomLevel) => Promise<boolean>,
  storage: FlagStorage | null,
): Promise<boolean> {
  const applied = await waitAtMost(applyZoom(readZoomLevel(storage)), zoomWaitMs, true);
  const zoomRefused = !applied;
  mountInterface(target, zoomRefused);
  return zoomRefused;
}
