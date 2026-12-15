import type { FlagStorage } from "./focus";

export const zoomLevels = [50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200] as const;

export type ZoomLevel = (typeof zoomLevels)[number];
export type ZoomAction = "in" | "out" | "reset";

export const defaultZoom: ZoomLevel = 100;

const zoomStorageKey = "herrscher.zoom";

export function isZoomLevel(value: unknown): value is ZoomLevel {
  return zoomLevels.some((level) => level === value);
}

export function zoomAfter(current: ZoomLevel, action: ZoomAction): ZoomLevel {
  if (action === "reset") {
    return defaultZoom;
  }
  const index = zoomLevels.indexOf(current);
  if (index === -1) {
    return current;
  }
  const stepped =
    action === "in" ? Math.min(index + 1, zoomLevels.length - 1) : Math.max(index - 1, 0);
  const next = zoomLevels[stepped];
  return next === undefined ? current : next;
}

export function readZoomLevel(storage: FlagStorage | null): ZoomLevel {
  try {
    const value = Number(storage?.getItem(zoomStorageKey));
    return isZoomLevel(value) ? value : defaultZoom;
  } catch {
    return defaultZoom;
  }
}

export function writeZoomLevel(storage: FlagStorage | null, level: ZoomLevel): void {
  try {
    storage?.setItem(zoomStorageKey, String(level));
  } catch {
    return;
  }
}

export function zoomStorage(): FlagStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
