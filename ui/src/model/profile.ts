import { isShortcut } from "./shortcuts";
import { isThemeChoice, type ThemeChoice } from "./theme";
import { decodeJson, isRow, type Row } from "./wire";

export const profileVersion = 1;
export const maxProfileEntries = 256;
export const maxProfileText = 128;
export const maxLayouts = 8;
export const maxLayoutName = 40;

export interface RailPrefs {
  order: string[];
  hidden: string[];
  icons: Record<string, string>;
}

export interface WidgetPrefs {
  order: string[];
  hidden: string[];
}

export interface RailArrangement {
  order: string[];
  hidden: string[];
}

export interface SavedLayout {
  name: string;
  rail: RailArrangement;
  widgets: WidgetPrefs;
}

export interface UIProfile {
  theme: ThemeChoice;
  rail: RailPrefs;
  shortcuts: Record<string, string>;
  mutedNotices: string[];
  widgets: WidgetPrefs;
  layouts: SavedLayout[];
}

export interface ProfileRead {
  profile: UIProfile;
  writable: boolean;
}

const emptyWidgets: WidgetPrefs = { order: [], hidden: [] };

export const defaultProfile: UIProfile = {
  theme: "system",
  rail: { order: [], hidden: [], icons: {} },
  shortcuts: {},
  mutedNotices: [],
  widgets: emptyWidgets,
  layouts: [],
};

export function readProfile(text: string): ProfileRead {
  if (text.trim() === "") {
    return { profile: defaultProfile, writable: true };
  }
  const decoded = decodeJson(text);
  if (!isRow(decoded) || decoded.version !== profileVersion) {
    return readOnlyDefault;
  }
  const profile = profileOf(decoded);
  return profile === null ? readOnlyDefault : { profile, writable: true };
}

const readOnlyDefault: ProfileRead = { profile: defaultProfile, writable: false };

export function serializeProfile(profile: UIProfile): string {
  return JSON.stringify({
    version: profileVersion,
    theme: profile.theme,
    rail: profile.rail,
    shortcuts: profile.shortcuts,
    mutedNotices: profile.mutedNotices,
    widgets: profile.widgets,
    layouts: profile.layouts,
  });
}

export function withTheme(profile: UIProfile, theme: ThemeChoice): UIProfile {
  return { ...profile, theme };
}

export function withHidden(profile: UIProfile, id: string, hidden: boolean): UIProfile {
  const others = profile.rail.hidden.filter((item) => item !== id);
  return {
    ...profile,
    rail: { ...profile.rail, hidden: hidden ? [...others, id] : others },
  };
}

export function withIcon(profile: UIProfile, id: string, icon: string | null): UIProfile {
  const icons = { ...profile.rail.icons };
  if (icon === null) {
    delete icons[id];
  } else {
    icons[id] = icon;
  }
  return { ...profile, rail: { ...profile.rail, icons } };
}

export function withRailOrder(profile: UIProfile, order: string[]): UIProfile {
  return { ...profile, rail: { ...profile.rail, order } };
}

export function withShortcut(profile: UIProfile, id: string, shortcut: string | null): UIProfile {
  const shortcuts = { ...profile.shortcuts };
  if (shortcut === null) {
    delete shortcuts[id];
  } else {
    shortcuts[id] = shortcut;
  }
  return { ...profile, shortcuts };
}

export function withNoticeMuted(profile: UIProfile, key: string, muted: boolean): UIProfile {
  const others = profile.mutedNotices.filter((item) => item !== key);
  return { ...profile, mutedNotices: muted ? [...others, key] : others };
}

export function withWidgetHidden(profile: UIProfile, key: string, hidden: boolean): UIProfile {
  const others = profile.widgets.hidden.filter((item) => item !== key);
  return {
    ...profile,
    widgets: { ...profile.widgets, hidden: hidden ? [...others, key] : others },
  };
}

export function withWidgetOrder(profile: UIProfile, order: string[]): UIProfile {
  return { ...profile, widgets: { ...profile.widgets, order } };
}

export function isLayoutName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length > 0 && trimmed.length <= maxLayoutName;
}

export function canSaveLayout(profile: UIProfile, name: string): boolean {
  const trimmed = name.trim();
  if (!isLayoutName(trimmed)) {
    return false;
  }
  const exists = profile.layouts.some((item) => item.name === trimmed);
  return exists || profile.layouts.length < maxLayouts;
}

export function saveLayout(profile: UIProfile, name: string): UIProfile {
  if (!canSaveLayout(profile, name)) {
    return profile;
  }
  const trimmed = name.trim();
  const layout: SavedLayout = {
    name: trimmed,
    rail: { order: profile.rail.order, hidden: profile.rail.hidden },
    widgets: profile.widgets,
  };
  const exists = profile.layouts.some((item) => item.name === trimmed);
  const layouts = exists
    ? profile.layouts.map((item) => (item.name === trimmed ? layout : item))
    : [...profile.layouts, layout];
  return { ...profile, layouts };
}

export function recallLayout(profile: UIProfile, name: string): UIProfile {
  const layout = profile.layouts.find((item) => item.name === name);
  if (layout === undefined) {
    return profile;
  }
  return {
    ...profile,
    rail: { ...profile.rail, order: layout.rail.order, hidden: layout.rail.hidden },
    widgets: layout.widgets,
  };
}

function profileOf(row: Row): UIProfile | null {
  const rail = row.rail;
  if (!isThemeChoice(row.theme) || !isRow(rail)) {
    return null;
  }
  if (!isStringList(rail.order) || !isStringList(rail.hidden) || !isStringMap(rail.icons)) {
    return null;
  }
  const shortcuts = row.shortcuts === undefined ? {} : shortcutsOf(row.shortcuts);
  const mutedNotices = row.mutedNotices === undefined ? [] : stringListOf(row.mutedNotices);
  const widgets = row.widgets === undefined ? emptyWidgets : arrangementOf(row.widgets);
  const layouts = row.layouts === undefined ? [] : layoutsOf(row.layouts);
  if (shortcuts === null || mutedNotices === null || widgets === null || layouts === null) {
    return null;
  }
  return {
    theme: row.theme,
    rail: { order: rail.order, hidden: rail.hidden, icons: rail.icons },
    shortcuts,
    mutedNotices,
    widgets,
    layouts,
  };
}

function shortcutsOf(value: unknown): Record<string, string> | null {
  if (!isRow(value) || Object.keys(value).length > maxProfileEntries) {
    return null;
  }
  const entries = Object.entries(value);
  const valid = entries.every(
    ([id, shortcut]) =>
      isBounded(id) && typeof shortcut === "string" && (shortcut === "" || isShortcut(shortcut)),
  );
  return valid ? Object.fromEntries(entries as [string, string][]) : null;
}

function arrangementOf(value: unknown): WidgetPrefs | null {
  if (!isRow(value) || !isStringList(value.order) || !isStringList(value.hidden)) {
    return null;
  }
  return { order: value.order, hidden: value.hidden };
}

function layoutsOf(value: unknown): SavedLayout[] | null {
  if (!Array.isArray(value) || value.length > maxLayouts) {
    return null;
  }
  const layouts: SavedLayout[] = [];
  for (const item of value) {
    const layout = layoutOf(item);
    if (layout === null || layouts.some((other) => other.name === layout.name)) {
      return null;
    }
    layouts.push(layout);
  }
  return layouts;
}

function layoutOf(value: unknown): SavedLayout | null {
  if (!isRow(value) || typeof value.name !== "string" || !isLayoutName(value.name)) {
    return null;
  }
  const rail = arrangementOf(value.rail);
  const widgets = arrangementOf(value.widgets);
  if (rail === null || widgets === null) {
    return null;
  }
  return { name: value.name, rail, widgets };
}

function stringListOf(value: unknown): string[] | null {
  return isStringList(value) ? value : null;
}

function isBounded(text: string): boolean {
  return text.length <= maxProfileText;
}

function isStringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxProfileEntries &&
    value.every((item) => typeof item === "string" && isBounded(item))
  );
}

function isStringMap(value: unknown): value is Record<string, string> {
  return (
    isRow(value) &&
    Object.keys(value).length <= maxProfileEntries &&
    Object.entries(value).every(
      ([key, item]) => isBounded(key) && typeof item === "string" && isBounded(item),
    )
  );
}
