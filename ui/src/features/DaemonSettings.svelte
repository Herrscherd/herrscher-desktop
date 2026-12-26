<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, SettingRow, Stack } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import type { HealthSource } from "../model/health.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { serviceRestart, serviceUpdate } from "../verbs/catalog";
import ConfirmButton from "./ConfirmButton.svelte";
import DaemonFacts from "./DaemonFacts.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { health, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const snapshot = daemonResource(() => health.readSnapshot(language), { online: () => daemonOnline });
const write = new SettingsWrite(async () => undefined);
const frozen = $derived(!daemonOnline || write.busy !== null);
</script>

<ResourcePage title={t("settings.nav.daemon")} description={t("daemonSettings.description")} resource={snapshot} {write}>
  {#snippet content(read)}
    <Stack direction="row" gap={4} align="center" wrap>
      <DaemonFacts daemon={read.daemon} />
    </Stack>
  {/snippet}
  {#snippet after()}
    <Card bare>
      <SettingRow title={t("daemonSettings.restart")} description={t("daemonSettings.restart.description")} wrap>
        {#snippet control()}
          <ConfirmButton
            action={t("daemonSettings.restart.action")}
            confirm={t("daemonSettings.restart.confirm")}
            label={t("daemonSettings.restart")}
            disabled={frozen}
            onconfirm={() => void write.run("restart", () => act(serviceRestart, {}, language))}
          />
        {/snippet}
      </SettingRow>
      <SettingRow title={t("daemonSettings.update")} description={t("daemonSettings.update.description")} divided wrap>
        {#snippet control()}
          <ConfirmButton
            action={t("daemonSettings.update.action")}
            confirm={t("daemonSettings.update.confirm")}
            label={t("daemonSettings.update")}
            disabled={frozen}
            onconfirm={() => void write.run("update", () => act(serviceUpdate, {}, language))}
          />
        {/snippet}
      </SettingRow>
    </Card>
  {/snippet}
</ResourcePage>
