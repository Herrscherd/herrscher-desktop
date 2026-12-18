<script lang="ts">
import { useLocale } from "../i18n/context";
import { type DataColumn, DataTable, Notice, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import type { Listing } from "../model/listing";
import type { MCPRegistryRow } from "../model/mcp";

interface Props {
  registry: Listing<MCPRegistryRow> | null;
}

let { registry }: Props = $props();

const { t } = useLocale();
const columns = $derived<DataColumn[]>([
  { key: "name", label: t("agents.tools.column.name") },
  { key: "transport", label: t("agents.tools.column.transport") },
  { key: "status", label: t("agents.tools.column.status") },
  { key: "origin", label: t("agents.tools.column.origin") },
]);
</script>

{#if registry === null}
  <Text tone="di">{t("agents.loading")}</Text>
{:else if !registry.ok}
  <Notice
    lead={failureLead(registry.failure, t)}
    detail={failureDetail(registry.failure, t)}
  />
{:else}
  <Stack direction="column" gap={3} paddingCss="var(--space-16) var(--space-20)" grow>
    <Text size="xs" tone="di">{t("agents.scope.registry")}</Text>
    {#if registry.items.length === 0}
      <Text tone="di">{t("agents.tools.none")}</Text>
    {:else}
      <DataTable label={t("agents.tab.tools")} {columns} rows={registry.items} rowKey={(server) => server.name}>
        {#snippet cell(server: MCPRegistryRow, key: string)}
          <Text tone={key === "name" ? "fg" : "mu"} size="sm" truncate>
            {key === "name" ? server.name : key === "transport" ? server.transport : key === "status" ? server.status : server.origin}
          </Text>
        {/snippet}
      </DataTable>
    {/if}
  </Stack>
{/if}
