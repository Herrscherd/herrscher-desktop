import { describe, expect, it } from "vitest";
import { builtinShortcutTargets, defaultShortcutOf } from "./commandShortcuts";

describe("built-in shortcuts", () => {
  it("uses the platform modifier by default", () => {
    expect(defaultShortcutOf("palette", "Linux x86_64")).toBe("Control+K");
    expect(defaultShortcutOf("focus", "Linux x86_64")).toBe("Control+.");
    expect(defaultShortcutOf("palette", "MacIntel")).toBe("Meta+K");
    expect(defaultShortcutOf("focus", "MacIntel")).toBe("Meta+.");
  });

  it("applies overrides and disables an empty one", () => {
    const targets = builtinShortcutTargets("Linux", { palette: "Control+J", focus: "" });
    expect(targets).toEqual([
      { id: "palette", shortcut: "Control+J" },
      { id: "focus", shortcut: null },
    ]);
  });
});
