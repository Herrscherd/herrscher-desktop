export interface SettingsLayout {
  padding: string;
  width: 840 | "full";
}

const settingsNavStackWidth = 900;

export function stacksSettingsNav(viewportWidth: number): boolean {
  return viewportWidth < settingsNavStackWidth;
}

const standardLayout: SettingsLayout = { padding: "28px 40px 0", width: 840 };

const fullWidthLayout: SettingsLayout = { padding: "28px 32px 0", width: "full" };

const bareLayout: SettingsLayout = { padding: "0", width: "full" };

const fullWidthLayouts = new Map<string, SettingsLayout>([
  ["skills", fullWidthLayout],
  ["mcp", fullWidthLayout],
  ["providers", bareLayout],
]);

export function settingsLayoutFor(section: string, stacked = false): SettingsLayout {
  const layout = fullWidthLayouts.get(section) ?? standardLayout;
  return stacked ? { padding: "0", width: layout.width } : layout;
}
