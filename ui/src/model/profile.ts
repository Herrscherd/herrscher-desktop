import { parseThemeChoice, type ThemeChoice } from "./theme";
import { decodeJson, isRow, type Row } from "./wire";

export const profileVersion = 1;

export interface RailPrefs {
  order: string[];
  hidden: string[];
  icons: Record<string, string>;
}

export interface UIProfile {
  theme: ThemeChoice;
  rail: RailPrefs;
}

export interface ProfileRead {
  profile: UIProfile;
  writable: boolean;
}

export const defaultProfile: UIProfile = {
  theme: "system",
  rail: { order: [], hidden: [], icons: {} },
};

export function readProfile(text: string): ProfileRead {
  if (text.trim() === "") {
    return { profile: defaultProfile, writable: true };
  }
  const decoded = decodeJson(text);
  if (!isRow(decoded) || decoded.version !== profileVersion) {
    return { profile: defaultProfile, writable: false };
  }
  return {
    profile: {
      theme: parseThemeChoice(decoded.theme),
      rail: railPrefsOf(decoded.rail),
    },
    writable: true,
  };
}

export function serializeProfile(profile: UIProfile): string {
  return JSON.stringify({
    version: profileVersion,
    theme: profile.theme,
    rail: profile.rail,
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

function railPrefsOf(value: unknown): RailPrefs {
  if (!isRow(value)) {
    return defaultProfile.rail;
  }
  return {
    order: stringsOf(value, "order"),
    hidden: stringsOf(value, "hidden"),
    icons: stringMapOf(value, "icons"),
  };
}

function stringsOf(row: Row, key: string): string[] {
  const value = row[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function stringMapOf(row: Row, key: string): Record<string, string> {
  const value = row[key];
  if (!isRow(value)) {
    return {};
  }
  const map: Record<string, string> = {};
  for (const [name, item] of Object.entries(value)) {
    if (typeof item === "string") {
      map[name] = item;
    }
  }
  return map;
}
