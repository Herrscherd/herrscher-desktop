<script lang="ts">
import { useLocale } from "../i18n/context";
import { type DataColumn, DataTable, Dot, Stack, Text } from "../lib/ui";
import type { Listing } from "../model/listing";
import { type MCPRegistryRow, originText, statusLook } from "../model/mcp";
import TabState from "./TabState.svelte";

interface Props {
  registry: Listing<MCPRegistryRow> | null;
}

let { registry }: Props = $props();

const { t } = useLocale();
const columns = $derived<DataColumn[]>([
  { key: "name", label: t("agents.tools.column.name") },
  { key: "transport", label: t("agents.tools.column.transport"), width: "var(--size-110)" },
  { key: "status", label: t("agents.tools.column.status"), width: "var(--size-132)" },
  { key: "origin", label: t("agents.tools.column.origin"), width: "32%" },
]);
</script>

{#if registry === null}
  <TabState message={t("agents.loading")} />
{:else if !registry.ok}
  <TabState failure={registry.failure} />
{:else}
  <Stack direction="column" gap={3} paddingCss="var(--space-16) var(--space-20)" grow>
    <Text size="xs" tone="di">{t("agents.scope.registry")}</Text>
    {#if registry.items.length === 0}
      <Text tone="di">{t("agents.tools.none")}</Text>
    {:else}
      <DataTable label={t("agents.tab.tools")} {columns} fid="agent-tools" rows={registry.items} rowKey={(server) => server.name}>
        {#snippet cell(server: MCPRegistryRow, key: string)}
          {#if key === "status"}
            {@const look = statusLook(server.status)}
            <Stack direction="row" gap={2} align="center">
              <Dot tone={look.tone} />
              <Text tone="mu" size="sm" wrap="nowrap">{t(look.label)}</Text>
            </Stack>
          {:else}
            <Text tone={key === "name" ? "fg" : "mu"} size="sm" truncate>
              {key === "name" ? server.name : key === "transport" ? server.transport : originText(server, t)}
            </Text>
          {/if}
        {/snippet}
      </DataTable>
    {/if}
  </Stack>
{/if}
