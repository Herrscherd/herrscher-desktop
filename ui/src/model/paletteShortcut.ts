export type PaletteShortcutStep = "ignore" | "focus-search" | "toggle-palette";

export interface PaletteShortcutState {
  action: string | undefined;
  blocked: boolean;
  searchAvailable: boolean;
  paletteOpen: boolean;
}

export function paletteShortcutStep({
  action,
  blocked,
  searchAvailable,
  paletteOpen,
}: PaletteShortcutState): PaletteShortcutStep {
  if (action !== "palette" || blocked) {
    return "ignore";
  }
  return searchAvailable && !paletteOpen ? "focus-search" : "toggle-palette";
}
