import type { Session } from "./sessions";

export interface ShortcutPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export interface FlagStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PaneRequest {
  focused: boolean;
  sidebarOpen: boolean;
  panelOpen: boolean;
  hasSelection: boolean;
}

export interface PaneVisibility {
  focusedView: boolean;
  list: boolean;
  panel: boolean;
}

export interface FocusSummary {
  cost: number;
}

const focusStorageKey = "herrscher.focus";
const focusedValue = "1";

export function isFocusShortcut(press: ShortcutPress): boolean {
  return (press.ctrlKey || press.metaKey) && !press.altKey && press.key === ".";
}

export function visiblePanes(request: PaneRequest): PaneVisibility {
  const focusedView = request.focused && request.hasSelection;
  return {
    focusedView,
    list: request.sidebarOpen && !focusedView,
    panel: request.panelOpen && !focusedView,
  };
}

export function focusSummary(session: Session): FocusSummary | null {
  return session.usage === null ? null : { cost: session.usage.cost };
}

export function readFocusFlag(storage: FlagStorage | null): boolean {
  try {
    return storage?.getItem(focusStorageKey) === focusedValue;
  } catch {
    return false;
  }
}

export function writeFocusFlag(storage: FlagStorage | null, focused: boolean): boolean {
  try {
    storage?.setItem(focusStorageKey, focused ? focusedValue : "0");
    return true;
  } catch {
    return false;
  }
}

export function focusStorage(): FlagStorage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}
