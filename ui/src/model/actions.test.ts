import { describe, expect, it } from "vitest";
import en from "../i18n/en.json";
import fr from "../i18n/fr.json";
import {
  type ActionId,
  actionDeclarations,
  paletteActionsIn,
  shortcutActions,
  shortcutLabelOf,
  shortcutOfAction,
} from "./actions";
import { builtinShortcutIds, defaultShortcutOf, launchShortcutOf } from "./commandShortcuts";

const platforms = ["Linux x86_64", "MacIntel", "Win32"];
const actionIds = Object.keys(actionDeclarations) as ActionId[];

describe("action registry", () => {
  it("binds each built-in shortcut to a distinct action", () => {
    const bound = Object.values(shortcutActions);
    expect(new Set(bound).size).toBe(bound.length);
    expect(bound.length).toBe(builtinShortcutIds.length);
  });

  it("finds the shortcut of an action and none for an unbound one", () => {
    expect(shortcutOfAction("toggleFocus")).toBe("focus");
    expect(shortcutOfAction("newSession")).toBeNull();
  });

  it("labels each shortcut with the label of its action", () => {
    expect(shortcutLabelOf("focus")).toBe("palette.action.toggleFocus");
    expect(shortcutLabelOf("palette")).toBe("shortcuts.palette");
  });

  it("has a translated label in both catalogs for every action", () => {
    for (const action of actionIds) {
      const key = actionDeclarations[action].label;
      expect(fr).toHaveProperty([key]);
      expect(en).toHaveProperty([key]);
    }
  });
});

describe("shortcut conflicts", () => {
  it("assigns no two built-in or launch shortcuts the same keys on any platform", () => {
    for (const platform of platforms) {
      const defaults = [
        ...builtinShortcutIds.map((id) => defaultShortcutOf(id, platform)),
        launchShortcutOf(platform),
      ];
      expect(new Set(defaults).size).toBe(defaults.length);
    }
  });
});

describe("palette actions by view and availability", () => {
  it("offers the global actions in every view", () => {
    for (const view of ["sessions", "review", "fleet", "agents", "settings"]) {
      const actions = paletteActionsIn(view, { hasSelection: false });
      expect(actions).toEqual(expect.arrayContaining(["newSession", "reconnect"]));
    }
  });

  it("offers focus mode only in the sessions view", () => {
    expect(paletteActionsIn("sessions", { hasSelection: true })).toContain("toggleFocus");
    expect(paletteActionsIn("review", { hasSelection: true })).not.toContain("toggleFocus");
  });

  it("offers the panel toggle in every view, where its effect shows", () => {
    for (const view of ["sessions", "review", "fleet"]) {
      expect(paletteActionsIn(view, { hasSelection: false })).toContain("togglePanel");
    }
  });

  it("offers focus mode only with a selected session", () => {
    expect(paletteActionsIn("sessions", { hasSelection: true })).toContain("toggleFocus");
    expect(paletteActionsIn("sessions", { hasSelection: false })).not.toContain("toggleFocus");
  });

  it("n'offre une action de relecture que si l'écran la propose à cet instant", () => {
    const offered = ["reviewExpand"];
    const proposed = paletteActionsIn("review", { hasSelection: true, offered });
    expect(proposed).toContain("reviewExpand");
    expect(proposed).not.toContain("reviewDiscard");
    expect(paletteActionsIn("sessions", { hasSelection: true, offered })).not.toContain(
      "reviewExpand",
    );
  });

  it("never offers an action that is hidden from the palette", () => {
    const offered = paletteActionsIn("sessions", { hasSelection: true });
    for (const action of actionIds) {
      if (!actionDeclarations[action].palette) {
        expect(offered).not.toContain(action);
      }
    }
  });
});
