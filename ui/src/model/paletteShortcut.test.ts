import { describe, expect, it } from "vitest";
import { paletteShortcutStep } from "./paletteShortcut";

const idle = { action: "palette", blocked: false, searchAvailable: true, paletteOpen: false };

describe("paletteShortcutStep", () => {
  it("ignores every shortcut that is not the palette one", () => {
    expect(paletteShortcutStep({ ...idle, action: "focus" })).toBe("ignore");
    expect(paletteShortcutStep({ ...idle, action: undefined })).toBe("ignore");
  });

  it("ignores the palette shortcut while a new session or the first run is open", () => {
    expect(paletteShortcutStep({ ...idle, blocked: true })).toBe("ignore");
  });

  it("focuses the sub-agents filter when the screen has one and the palette is closed", () => {
    expect(paletteShortcutStep(idle)).toBe("focus-search");
  });

  it("closes the palette when it is open, even on the sub-agents screen", () => {
    expect(paletteShortcutStep({ ...idle, paletteOpen: true })).toBe("toggle-palette");
  });

  it("toggles the palette on every other screen", () => {
    expect(paletteShortcutStep({ ...idle, searchAvailable: false })).toBe("toggle-palette");
  });
});
