<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card } from "../lib/ui";
import CommandRow from "./CommandRow.svelte";
import SettingsPage from "./SettingsPage.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

const { t } = useLocale();
let { registry: _registry }: Partial<SettingsPageProps> = $props();
</script>

<SettingsPage title={t("settings.nav.editors")} description={t("editors.description")}>
  <Card bare>
    <CommandRow title={t("editors.mcp.title")} description={t("editors.mcp.description")} command="herrscher mcp" />
  </Card>
</SettingsPage>
