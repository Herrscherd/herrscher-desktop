export interface SettingsLayout {
  padding: string;
  width: 840 | "full";
}

const standardLayout: SettingsLayout = { padding: "28px 40px 0", width: 840 };

const fullWidthLayouts = new Map<string, SettingsLayout>([
  ["skills", { padding: "28px 32px 0", width: "full" }],
  ["mcp", { padding: "28px 32px 0", width: "full" }],
]);

export function settingsLayoutFor(section: string): SettingsLayout {
  return fullWidthLayouts.get(section) ?? standardLayout;
}
