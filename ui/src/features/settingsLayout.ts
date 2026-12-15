export interface SettingsLayout {
  padding: string;
  width: 840 | "full";
}

const standardLayout: SettingsLayout = { padding: "28px 40px 0", width: 840 };

const fullWidthLayout: SettingsLayout = { padding: "28px 32px 0", width: "full" };

const bareLayout: SettingsLayout = { padding: "0", width: "full" };

const fullWidthLayouts = new Map<string, SettingsLayout>([
  ["skills", fullWidthLayout],
  ["mcp", fullWidthLayout],
  ["providers", bareLayout],
]);

export function settingsLayoutFor(section: string): SettingsLayout {
  return fullWidthLayouts.get(section) ?? standardLayout;
}
