<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, SettingRow, Stack, Text } from "../lib/ui";
import SettingsPageHead from "./SettingsPageHead.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

const { t } = useLocale();
let { registry: _registry }: Partial<SettingsPageProps> = $props();
</script>

<SettingsPageHead title={t("settings.nav.surfaces")} description={t("surfaces.description")} descriptionWidth="560px" />

<Stack gap={2} marginCss="var(--space-16) 0 0">
  <Text as="h2" size="md" weight={500} tone="mu" leading="body">{t("surfaces.terminal.title")}</Text>
  <Card bare>
    <SettingRow title={t("surfaces.shell.title")} description={t("surfaces.shell.description")} />
  </Card>
</Stack>
