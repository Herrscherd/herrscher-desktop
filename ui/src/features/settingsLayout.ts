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

const stackedPadding = "var(--space-20) var(--space-16)";

const centredColumn: SettingsLayoutPair = {
  wide: { padding: "var(--space-28) var(--space-40)", width: 840 },
  stacked: { padding: stackedPadding, width: 840 },
};

const listAndDetail: SettingsLayoutPair = {
  wide: { padding: "var(--space-28) var(--space-32)", width: "full" },
  stacked: { padding: stackedPadding, width: "full" },
};

const listAndDetailSections: ReadonlySet<string> = new Set(["skills", "mcp"]);

export function settingsLayoutFor(section: string, stacked = false): SettingsLayout {
  const pair = listAndDetailSections.has(section) ? listAndDetail : centredColumn;
  return stacked ? pair.stacked : pair.wide;
}
