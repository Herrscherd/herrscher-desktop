<script lang="ts">
import { appVersion } from "../bridge/appVersion";
import { useLocale } from "../i18n/context";
import { Button, Card, SettingRow, Text } from "../lib/ui";
import { shortVersion } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import SettingsPage from "./SettingsPage.svelte";

interface Props {
  registry: Registry;
  health: HealthSource;
}

let { registry, health }: Props = $props();

const { t } = useLocale();
const daemonVersion = $derived(health.snapshot === null ? "" : shortVersion(health.snapshot.daemon.version));
</script>

<SettingsPage title={t("settings.nav.about")} description={t("about.description")}>
  <Card bare>
    <SettingRow title={t("about.app")} description={t("about.app.description")}>
      {#snippet control()}
        <Text size="sm" tone="tx" mono>{appVersion}</Text>
      {/snippet}
    </SettingRow>
    <SettingRow title={t("about.daemon")} description={t("about.daemon.description")} divided>
      {#snippet control()}
        <Text size="sm" tone="tx" mono>{daemonVersion === "" ? t("about.daemon.offline") : daemonVersion}</Text>
        <Button variant="outline" size="sm" onclick={() => registry.open(settingsRoute("diagnostic"))}>{t("about.diagnostic")}</Button>
      {/snippet}
    </SettingRow>
  </Card>
</SettingsPage>
