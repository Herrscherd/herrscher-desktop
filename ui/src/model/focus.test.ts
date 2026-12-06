import { describe, expect, it } from "vitest";
import {
  afterFocusToggle,
  afterListRequest,
  afterPanelRequest,
  type FlagStorage,
  focusShortcutKeys,
  focusSummary,
  isFocusShortcut,
  readFocusFlag,
  shortcutModifier,
  visiblePanes,
  writeFocusFlag,
} from "./focus";
import type { Session } from "./sessions";

function press(
  key: string,
  modifiers: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; repeat?: boolean } = {},
) {
  return {
    key,
    ctrlKey: modifiers.ctrlKey ?? false,
    metaKey: modifiers.metaKey ?? false,
    altKey: modifiers.altKey ?? false,
    repeat: modifiers.repeat ?? false,
  };
}

function session(usage: Session["usage"]): Session {
  return {
    name: "inventaire",
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: "",
    gateways: [],
    task: "",
    parent: "",
    usage,
  };
}

const usage = {
  cost: 1.84,
  tokensIn: 1200,
  tokensOut: 300,
  turns: 4,
  costCap: 5,
  tokenCap: 100000,
  startedAt: null,
  pausedReason: "",
};

function memoryStorage(): FlagStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const throwingStorage: FlagStorage = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
};

function fullStorage(stored: string): FlagStorage {
  return {
    getItem: () => stored,
    setItem: () => {
      throw new Error("quota exceeded");
    },
  };
}

describe("isFocusShortcut", () => {
  it("toggles on Ctrl+. and Cmd+.", () => {
    expect(isFocusShortcut(press(".", { ctrlKey: true }))).toBe(true);
    expect(isFocusShortcut(press(".", { metaKey: true }))).toBe(true);
  });

  it("ignores the bare dot, other keys and Alt combinations", () => {
    expect(isFocusShortcut(press("."))).toBe(false);
    expect(isFocusShortcut(press(",", { ctrlKey: true }))).toBe(false);
    expect(isFocusShortcut(press("k", { ctrlKey: true }))).toBe(false);
    expect(isFocusShortcut(press(".", { ctrlKey: true, altKey: true }))).toBe(false);
  });

  it("ignores the auto-repeat of a held shortcut so it toggles once", () => {
    expect(isFocusShortcut(press(".", { ctrlKey: true, repeat: true }))).toBe(false);
    expect(isFocusShortcut(press(".", { metaKey: true, repeat: true }))).toBe(false);
  });

  it("leaves Escape alone so it keeps interrupting the turn", () => {
    expect(isFocusShortcut(press("Escape"))).toBe(false);
    expect(isFocusShortcut(press("Escape", { ctrlKey: true }))).toBe(false);
  });
});

describe("shortcutModifier", () => {
  it("uses Cmd on macOS platforms", () => {
    expect(shortcutModifier("MacIntel")).toBe("meta");
    expect(shortcutModifier("macOS")).toBe("meta");
  });

  it("uses Ctrl elsewhere and when the platform is unknown", () => {
    expect(shortcutModifier("Win32")).toBe("ctrl");
    expect(shortcutModifier("Linux x86_64")).toBe("ctrl");
    expect(shortcutModifier("")).toBe("ctrl");
  });

  it("names the same modifier in the accessible shortcut", () => {
    expect(focusShortcutKeys("meta")).toBe("Meta+.");
    expect(focusShortcutKeys("ctrl")).toBe("Control+.");
  });
});

describe("visiblePanes", () => {
  it("hides the session list and the details panel in focus", () => {
    expect(
      visiblePanes({ focused: true, sidebarOpen: true, panelOpen: true, hasSelection: true }),
    ).toEqual({ focusedView: true, list: false, panel: false });
  });

  it("keeps the layout of master outside focus", () => {
    expect(
      visiblePanes({ focused: false, sidebarOpen: true, panelOpen: false, hasSelection: true }),
    ).toEqual({ focusedView: false, list: true, panel: false });
    expect(
      visiblePanes({ focused: false, sidebarOpen: false, panelOpen: true, hasSelection: false }),
    ).toEqual({ focusedView: false, list: false, panel: true });
  });

  it("does not enter focus without a selected session", () => {
    expect(
      visiblePanes({ focused: true, sidebarOpen: true, panelOpen: true, hasSelection: false }),
    ).toEqual({ focusedView: false, list: true, panel: true });
  });
});

describe("afterFocusToggle", () => {
  it("enters focus with a selected session and leaves it on the next toggle", () => {
    const entered = afterFocusToggle({ focused: false, sidebarOpen: true, panelOpen: true }, true);
    expect(entered.focused).toBe(true);
    expect(afterFocusToggle(entered, true).focused).toBe(false);
  });

  it("keeps the list and the panel as they were, so leaving focus restores them", () => {
    expect(afterFocusToggle({ focused: false, sidebarOpen: false, panelOpen: true }, true)).toEqual(
      { focused: true, sidebarOpen: false, panelOpen: true },
    );
  });

  it("does nothing without a selected session", () => {
    const state = { focused: false, sidebarOpen: true, panelOpen: true };
    expect(afterFocusToggle(state, false)).toEqual(state);
  });
});

describe("afterListRequest", () => {
  it("leaves focus and shows the session list", () => {
    expect(afterListRequest({ focused: true, sidebarOpen: false, panelOpen: true })).toEqual({
      focused: false,
      sidebarOpen: true,
      panelOpen: true,
    });
  });
});

describe("afterPanelRequest", () => {
  it("leaves focus and shows the panel when focus hides it", () => {
    expect(afterPanelRequest({ focused: true, sidebarOpen: true, panelOpen: true }, true)).toEqual({
      focused: false,
      sidebarOpen: true,
      panelOpen: true,
    });
    expect(afterPanelRequest({ focused: true, sidebarOpen: true, panelOpen: false }, true)).toEqual(
      {
        focused: false,
        sidebarOpen: true,
        panelOpen: true,
      },
    );
  });

  it("hides an open panel outside focus and without changing focus", () => {
    expect(afterPanelRequest({ focused: false, sidebarOpen: true, panelOpen: true }, true)).toEqual(
      {
        focused: false,
        sidebarOpen: true,
        panelOpen: false,
      },
    );
  });

  it("shows a hidden panel outside focus", () => {
    expect(
      afterPanelRequest({ focused: false, sidebarOpen: true, panelOpen: false }, false),
    ).toEqual({
      focused: false,
      sidebarOpen: true,
      panelOpen: true,
    });
  });
});

describe("focusSummary", () => {
  it("shows only the session cost the daemon reports", () => {
    expect(focusSummary(session(usage))).toEqual({ cost: 1.84 });
  });

  it("has no pill without usage", () => {
    expect(focusSummary(session(null))).toBeNull();
  });
});

describe("focus storage", () => {
  it("remembers the focus flag between reads", () => {
    const storage = memoryStorage();
    writeFocusFlag(storage, true);
    expect(readFocusFlag(storage)).toBe(true);
    writeFocusFlag(storage, false);
    expect(readFocusFlag(storage)).toBe(false);
  });

  it("starts unfocused when nothing was stored or no storage exists", () => {
    expect(readFocusFlag(memoryStorage())).toBe(false);
    expect(readFocusFlag(null)).toBe(false);
  });

  it("survives a storage that throws on every access", () => {
    expect(() => writeFocusFlag(throwingStorage, true)).not.toThrow();
    expect(readFocusFlag(throwingStorage)).toBe(false);
  });

  it("keeps the stored flag when the storage refuses the write", () => {
    const storage = fullStorage("1");
    expect(() => writeFocusFlag(storage, false)).not.toThrow();
    expect(readFocusFlag(storage)).toBe(true);
  });
});
