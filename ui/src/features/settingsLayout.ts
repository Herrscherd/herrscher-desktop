export interface SettingsLayout {
  padding: string;
  width: 840 | "full";
}

const settingsNavStackWidth = 900;

export function stacksSettingsNav(viewportWidth: number): boolean {
  return viewportWidth < settingsNavStackWidth;
}

interface SettingsLayoutPair {
  wide: SettingsLayout;
  stacked: SettingsLayout;
}

const stackedPadding = "var(--space-20) var(--space-16) 0";

const standardLayout: SettingsLayoutPair = {
  wide: { padding: "var(--space-28) var(--space-40) 0", width: 840 },
  stacked: { padding: stackedPadding, width: 840 },
};

const fullWidthLayout: SettingsLayoutPair = {
  wide: { padding: "var(--space-28) var(--space-32) 0", width: "full" },
  stacked: { padding: stackedPadding, width: "full" },
};

const bareLayout: SettingsLayoutPair = {
  wide: { padding: "0", width: "full" },
  stacked: { padding: "0", width: "full" },
};

const layoutPairs = new Map<string, SettingsLayoutPair>([
  ["skills", fullWidthLayout],
  ["mcp", fullWidthLayout],
  ["providers", bareLayout],
]);

export function settingsLayoutFor(section: string, stacked = false): SettingsLayout {
  const pair = layoutPairs.get(section) ?? standardLayout;
  return stacked ? pair.stacked : pair.wide;
}
