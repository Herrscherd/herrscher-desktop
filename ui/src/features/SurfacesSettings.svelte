<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, SettingRow, } from "../lib/ui";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

const { t } = useLocale();
let { registry: _registry }: Partial<SettingsPageProps> = $props();
</script>

<SettingsPage title={t("settings.nav.surfaces")} description={t("surfaces.description")}>
  <SettingsSection title={t("surfaces.terminal.title")}>
    <Card bare>
      <SettingRow title={t("surfaces.shell.title")} description={t("surfaces.shell.description")} />
    </Card>
  </SettingsSection>
</SettingsPage>
