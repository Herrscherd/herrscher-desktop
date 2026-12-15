import type { FlagStorage } from "./model/focus";
import { readZoomLevel, type ZoomLevel } from "./model/zoom";

export async function startInterface(
  target: HTMLElement,
  mountInterface: (target: HTMLElement) => void,
  applyZoom: (level: ZoomLevel) => Promise<void>,
  storage: FlagStorage | null,
): Promise<void> {
  await applyZoom(readZoomLevel(storage));
  mountInterface(target);
}
