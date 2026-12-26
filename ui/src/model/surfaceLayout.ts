import type { SurfaceId } from "./surfaceMenu";

export const panelTabs = ["browser", "diff", "pullRequest", "files", "links", "device"] as const;
export type SurfaceTab = (typeof panelTabs)[number];
export type PanelSurface = SurfaceTab | "terminal";

export interface SurfaceLayout {
  tabs: readonly SurfaceTab[];
  active: SurfaceTab | null;
  terminal: boolean;
  whole: boolean;
}

export const emptyLayout: SurfaceLayout = { tabs: [], active: null, terminal: false, whole: false };

export function isPanelSurface(surface: SurfaceId): surface is PanelSurface {
  return surface !== "aside" && surface !== "editor";
}

export function withSurface(
  layout: SurfaceLayout,
  surface: PanelSurface,
  whole: boolean,
): SurfaceLayout {
  if (surface === "terminal") {
    return { ...layout, terminal: true, whole };
  }
  const tabs = layout.tabs.includes(surface) ? layout.tabs : [...layout.tabs, surface];
  return { ...layout, tabs, active: surface, whole };
}
