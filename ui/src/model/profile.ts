import { type NoticeSound, noticeSounds } from "../lib/noticeSound";
import { isShortcut } from "./shortcuts";
import { maxPluginSvgLength } from "./svgPlain";
import { isThemeChoice, type ThemeChoice } from "./theme";
import { decodeJson, isRow, type Row } from "./wire";

export const profileVersion = 1;
export const maxProfileEntries = 256;
export const maxProfileText = 128;
export const maxLayouts = 8;
export const maxLayoutName = 40;
export const maxProfileBytes = 256 << 10;
export const densities = ["comfortable", "compact"] as const;
export const accents = ["indigo", "teal", "amber"] as const;

export type Density = (typeof densities)[number];
export type Accent = (typeof accents)[number];
export type ProfileIssue = "corrupt" | "future" | "tooLarge";

export interface Appearance {
  density: Density;
  accent: Accent;
}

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
  appearance: Appearance;
  rail: RailPrefs;
  shortcuts: Record<string, string>;
  mutedNotices: string[];
  turnsOnlyWhenAway: boolean;
  noticeSound: NoticeSound;
  widgets: WidgetPrefs;
  layouts: SavedLayout[];
}

export interface ProfileRead {
  profile: UIProfile;
  writable: boolean;
  issue: ProfileIssue | null;
  ignoredShortcuts: string[];
}

const emptyWidgets: WidgetPrefs = { order: [], hidden: [] };

export const defaultAppearance: Appearance = { density: "comfortable", accent: accents[0] };

export const defaultProfile: UIProfile = {
  theme: "system",
  appearance: defaultAppearance,
  rail: { order: [], hidden: [], icons: {} },
  shortcuts: {},
  mutedNotices: ["skill"],
  turnsOnlyWhenAway: true,
  noticeSound: "soft",
  widgets: emptyWidgets,
  layouts: [],
};

export function readProfile(text: string): ProfileRead {
  if (byteLength(text) > maxProfileBytes) {
    return readOnlyWith("tooLarge");
  }
  if (text.trim() === "") {
    return { profile: defaultProfile, writable: true, issue: null, ignoredShortcuts: [] };
  }
  const decoded = decodeJson(text);
  if (!isRow(decoded)) {
    return readOnlyWith("corrupt");
  }
  if (typeof decoded.version === "number" && decoded.version > profileVersion) {
    return readOnlyWith("future");
  }
  const read = decoded.version === profileVersion ? profileOf(decoded) : null;
  return read === null
    ? readOnlyWith("corrupt")
    : {
        profile: read.profile,
        writable: true,
        issue: null,
        ignoredShortcuts: read.ignoredShortcuts,
      };
}

function readOnlyWith(issue: ProfileIssue): ProfileRead {
  return { profile: defaultProfile, writable: false, issue, ignoredShortcuts: [] };
}

export function fitsProfile(profile: UIProfile): boolean {
  return byteLength(serializeProfile(profile)) <= maxProfileBytes;
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function serializeProfile(profile: UIProfile): string {
  return JSON.stringify({
    version: profileVersion,
    theme: profile.theme,
    appearance: profile.appearance,
    rail: profile.rail,
    shortcuts: profile.shortcuts,
    mutedNotices: profile.mutedNotices,
    turnsOnlyWhenAway: profile.turnsOnlyWhenAway,
    noticeSound: profile.noticeSound,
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

export function withDensity(profile: UIProfile, density: Density): UIProfile {
  return { ...profile, appearance: { ...profile.appearance, density } };
}

export function withAccent(profile: UIProfile, accent: Accent): UIProfile {
  return { ...profile, appearance: { ...profile.appearance, accent } };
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

export function withTurnsOnlyWhenAway(profile: UIProfile, on: boolean): UIProfile {
  return { ...profile, turnsOnlyWhenAway: on };
}

export function withNoticeSound(profile: UIProfile, noticeSound: NoticeSound): UIProfile {
  return { ...profile, noticeSound };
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

export function deleteLayout(profile: UIProfile, name: string): UIProfile {
  return { ...profile, layouts: profile.layouts.filter((item) => item.name !== name) };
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

interface ProfileOf {
  profile: UIProfile;
  ignoredShortcuts: string[];
}

function profileOf(row: Row): ProfileOf | null {
  const rail = row.rail;
  if (!isThemeChoice(row.theme) || !isRow(rail)) {
    return null;
  }
  if (!isStringList(rail.order) || !isStringList(rail.hidden) || !isIconMap(rail.icons)) {
    return null;
  }
  const shortcuts: ShortcutsOf | null =
    row.shortcuts === undefined ? { kept: {}, ignored: [] } : shortcutsOf(row.shortcuts);
  const mutedNotices =
    row.mutedNotices === undefined ? defaultProfile.mutedNotices : stringListOf(row.mutedNotices);
  const turnsOnlyWhenAway = row.turnsOnlyWhenAway === undefined ? true : row.turnsOnlyWhenAway;
  const noticeSound = row.noticeSound === undefined ? defaultProfile.noticeSound : row.noticeSound;
  const widgets = row.widgets === undefined ? emptyWidgets : arrangementOf(row.widgets);
  const layouts = row.layouts === undefined ? [] : layoutsOf(row.layouts);
  const appearance =
    row.appearance === undefined ? defaultAppearance : appearanceOf(row.appearance);
  if (
    shortcuts === null ||
    mutedNotices === null ||
    typeof turnsOnlyWhenAway !== "boolean" ||
    !isNoticeSound(noticeSound) ||
    widgets === null ||
    layouts === null ||
    appearance === null
  ) {
    return null;
  }
  return {
    profile: {
      theme: row.theme,
      appearance,
      rail: { order: rail.order, hidden: rail.hidden, icons: rail.icons },
      shortcuts: shortcuts.kept,
      mutedNotices,
      turnsOnlyWhenAway,
      noticeSound,
      widgets,
      layouts,
    },
    ignoredShortcuts: shortcuts.ignored,
  };
}

interface ShortcutsOf {
  kept: Record<string, string>;
  ignored: string[];
}

function shortcutsOf(value: unknown): ShortcutsOf | null {
  if (!isRow(value) || Object.keys(value).length > maxProfileEntries) {
    return null;
  }
  const entries = Object.entries(value);
  if (!entries.every(([id, shortcut]) => isBounded(id) && typeof shortcut === "string")) {
    return null;
  }
  const texts = entries as [string, string][];
  const valid = texts.filter(([, shortcut]) => shortcut === "" || isShortcut(shortcut));
  const ignored = texts
    .filter(([, shortcut]) => shortcut !== "" && !isShortcut(shortcut))
    .map(([id]) => id);
  return { kept: Object.fromEntries(valid), ignored };
}

export function isDensity(value: unknown): value is Density {
  return isOneOf(densities, value);
}

export function isAccent(value: unknown): value is Accent {
  return isOneOf(accents, value);
}

function isNoticeSound(value: unknown): value is NoticeSound {
  return isOneOf(noticeSounds, value);
}

function appearanceOf(value: unknown): Appearance | null {
  if (!isRow(value) || !isDensity(value.density) || !isAccent(value.accent)) {
    return null;
  }
  return { density: value.density, accent: value.accent };
}

function isOneOf<const T extends readonly string[]>(
  choices: T,
  value: unknown,
): value is T[number] {
  return choices.some((choice) => choice === value);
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

function isIconMap(value: unknown): value is Record<string, string> {
  return (
    isRow(value) &&
    Object.keys(value).length <= maxProfileEntries &&
    Object.entries(value).every(
      ([key, item]) =>
        isBounded(key) && typeof item === "string" && item.length <= maxPluginSvgLength,
    )
  );
}

export type PrefsRead =
  | { kind: "pending" }
  | { kind: "failed" }
  | { kind: "read"; writable: boolean; revision: string | null };

export type ProfileStatus = "loading" | "unreadable" | "readonly" | "writable";

export function profileStatusOf(read: PrefsRead): ProfileStatus {
  if (read.kind === "pending") {
    return "loading";
  }
  if (read.kind === "failed") {
    return "unreadable";
  }
  if (!read.writable) {
    return "readonly";
  }
  return read.revision === null ? "unreadable" : "writable";
}
