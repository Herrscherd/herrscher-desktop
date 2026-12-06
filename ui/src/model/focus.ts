import type { MessageKey } from "../i18n";
import type { Session } from "./sessions";

export interface ShortcutPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat: boolean;
}

export interface FlagStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface FocusState {
  focused: boolean;
  sidebarOpen: boolean;
  panelOpen: boolean;
}

export interface PaneRequest extends FocusState {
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

export type ShortcutModifier = "ctrl" | "meta";

export const shortcutModifierKeys = {
  ctrl: "focus.modifier.ctrl",
  meta: "focus.modifier.meta",
} as const satisfies Record<ShortcutModifier, MessageKey>;

const focusStorageKey = "herrscher.focus";
const focusedValue = "1";

export function isFocusShortcut(press: ShortcutPress): boolean {
  return !press.repeat && (press.ctrlKey || press.metaKey) && !press.altKey && press.key === ".";
}

export function shortcutModifier(platform: string): ShortcutModifier {
  return /mac/i.test(platform) ? "meta" : "ctrl";
}

export function focusShortcutKeys(modifier: ShortcutModifier): string {
  return modifier === "meta" ? "Meta+." : "Control+.";
}

export function visiblePanes(request: PaneRequest): PaneVisibility {
  const focusedView = request.focused && request.hasSelection;
  return {
    focusedView,
    list: request.sidebarOpen && !focusedView,
    panel: request.panelOpen && !focusedView,
  };
}

export function afterListRequest(state: FocusState): FocusState {
  return { ...state, focused: false, sidebarOpen: true };
}

export function afterPanelRequest(state: FocusState, hasSelection: boolean): FocusState {
  if (visiblePanes({ ...state, hasSelection }).focusedView) {
    return { ...state, focused: false, panelOpen: true };
  }
  return { ...state, panelOpen: !state.panelOpen };
}

export function afterFocusToggle(state: FocusState, hasSelection: boolean): FocusState {
  if (!hasSelection) {
    return state;
  }
  return { ...state, focused: !state.focused };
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

export function writeFocusFlag(storage: FlagStorage | null, focused: boolean): void {
  try {
    storage?.setItem(focusStorageKey, focused ? focusedValue : "0");
  } catch {
    return;
  }
}

export function focusStorage(): FlagStorage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}
