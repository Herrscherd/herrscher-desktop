<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, SettingRow } from "../lib/ui";
import { type ConnectionRow, connectionListVerb, connectionTitle } from "../model/connections";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { formatDateTime } from "../model/format";
import type { HealthSource } from "../model/health.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act, list } from "../verbs/call";
import { connectionDefault, connectionRemove } from "../verbs/catalog";
import ConfirmButton from "./ConfirmButton.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { health, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const connections = daemonResource(() => list(connectionListVerb, {}, language).then(readingOfListing), {
  online: () => daemonOnline,
});
const write = new SettingsWrite(() => connections.reload());
const frozen = $derived(!daemonOnline || write.busy !== null);

function detail(row: ConnectionRow): string {
  return [
    health.vendorName(row.type),
    row.owner === "" ? "" : t("connections.owner", { owner: row.owner }),
    row.keyHint,
    row.lastUsed === null ? "" : t("connections.lastUsed", { time: formatDateTime(language, row.lastUsed) }),
  ]
    .filter((part) => part !== "")
    .join(", ");
}
</script>

<ResourcePage
  title={t("settings.nav.connections")}
  description={t("connections.description")}
  resource={connections}
  {write}
  emptyKey="connections.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet content(listed)}
    <Card bare>
      {#each listed as row, index (row.id)}
        <SettingRow title={connectionTitle(row)} description={detail(row)} divided={index > 0} wrap>
          {#snippet control()}
            {#if row.isDefault}
              <Chip tone="neutral" outline>{t("connector.default")}</Chip>
            {:else}
              <Button
                variant="outline"
                size="sm"
                disabled={frozen}
                label={t("connections.defaultNamed", { name: row.id })}
                onclick={() => void write.run(row.id, () => act(connectionDefault, { ref: row.id }, language))}
              >{t("connections.makeDefault")}</Button>
            {/if}
            <ConfirmButton
              action={t("connections.remove")}
              confirm={t("connections.remove.confirm")}
              label={t("connections.removeNamed", { name: row.id })}
              disabled={frozen}
              onconfirm={() => void write.run(row.id, () => act(connectionRemove, { ref: row.id }, language))}
            />
          {/snippet}
        </SettingRow>
      {/each}
    </Card>
  {/snippet}
</ResourcePage>
