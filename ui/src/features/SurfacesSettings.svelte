<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, SettingRow } from "../lib/ui";
import SettingsPageHead from "./SettingsPageHead.svelte";

const { t } = useLocale();
</script>

<SettingsPageHead title={t("settings.nav.surfaces")} description={t("surfaces.description")} />

<div class="card-wrap">
  <Card bare>
    <SettingRow title={t("surfaces.terminal.title")} description={t("surfaces.terminal.description")}>
      {#snippet control()}{/snippet}
    </SettingRow>
  </Card>
</div>

<style>
  .card-wrap {
    margin-top: 16px;
  }
</style>
