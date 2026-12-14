import { isThemeChoice, type ThemeChoice } from "./theme";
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

function profileOf(row: Row): UIProfile | null {
  const rail = row.rail;
  if (!isThemeChoice(row.theme) || !isRow(rail)) {
    return null;
  }
  if (!isStringList(rail.order) || !isStringList(rail.hidden) || !isStringMap(rail.icons)) {
    return null;
  }
  return { theme: row.theme, rail: { order: rail.order, hidden: rail.hidden, icons: rail.icons } };
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStringMap(value: unknown): value is Record<string, string> {
  return isRow(value) && Object.values(value).every((item) => typeof item === "string");
}
