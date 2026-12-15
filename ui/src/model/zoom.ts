export const zoomLevels = [50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200] as const;

export type ZoomLevel = (typeof zoomLevels)[number];
export type ZoomAction = "in" | "out" | "reset";

export const defaultZoom: ZoomLevel = 100;

export interface ZoomPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export function isZoomLevel(value: unknown): value is ZoomLevel {
  return zoomLevels.some((level) => level === value);
}

export function zoomAfter(current: ZoomLevel, action: ZoomAction): ZoomLevel {
  if (action === "reset") {
    return defaultZoom;
  }
  const index = zoomLevels.indexOf(current);
  const next =
    action === "in" ? Math.min(index + 1, zoomLevels.length - 1) : Math.max(index - 1, 0);
  return zoomLevels[next] ?? defaultZoom;
}

export function zoomActionOfPress(press: ZoomPress, mac: boolean): ZoomAction | null {
  const primary = mac ? press.metaKey : press.ctrlKey;
  const secondary = mac ? press.ctrlKey : press.metaKey;
  if (!primary || secondary || press.altKey) {
    return null;
  }
  switch (press.key) {
    case "=":
    case "+":
      return "in";
    case "-":
    case "_":
      return "out";
    case "0":
      return "reset";
    default:
      return null;
  }
}
