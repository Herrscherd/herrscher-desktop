<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, SettingRow, Stack } from "../lib/ui";
import SettingsPageHead from "./SettingsPageHead.svelte";

const { t } = useLocale();
</script>

<SettingsPageHead title={t("settings.nav.surfaces")} description={t("surfaces.description")} />

<Stack marginCss="16px 0 0">
  <Card bare>
    <SettingRow title={t("surfaces.terminal.title")} description={t("surfaces.terminal.description")}>
      {#snippet control()}{/snippet}
    </SettingRow>
  </Card>
</Stack>
