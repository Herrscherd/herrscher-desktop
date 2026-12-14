<script lang="ts">
import { useLocale } from "../i18n/context";
import { type DataColumn, DataTable, Notice, SearchField, Stack, Text } from "../lib/ui";
import type { Listing } from "../model/listing";
import { loadMemorySearch, type MemoryHit } from "../model/memorySearch";

const { language, t } = useLocale();
const searchDelayMs = 250;
let query = $state("");
let found = $state<Listing<MemoryHit> | null>(null);
const searched = $derived(query.trim());
const columns = $derived<DataColumn[]>([
  { key: "key", label: t("agents.memory.column.key") },
  { key: "kind", label: t("agents.memory.column.kind") },
  { key: "title", label: t("agents.memory.column.title") },
]);

$effect(() => {
  const text = searched;
  if (text === "") {
    found = null;
    return;
  }
  let stale = false;
  const timer = setTimeout(() => {
    void loadMemorySearch(language, text).then((listing) => {
      if (!stale) {
        found = listing;
      }
    });
  }, searchDelayMs);
  return () => {
    stale = true;
    clearTimeout(timer);
  };
});
</script>

<Stack direction="column" gap={3} paddingCss="16px 20px" grow>
  <SearchField bind:value={query} label={t("agents.memory.searchLabel")} placeholder={t("agents.memory.search")} />
  <Text size="xs" tone="di">{t("agents.scope.memory")}</Text>
  {#if searched === ""}
    <Text tone="di">{t("agents.memory.hint")}</Text>
  {:else if found === null}
    <Text tone="di">{t("agents.loading")}</Text>
  {:else if !found.ok}
    <Notice
      lead={t(`failure.${found.failure.code}`)}
      detail={found.failure.detail === "" ? t("daemon.noDetail") : found.failure.detail}
    />
  {:else if found.items.length === 0}
    <Text tone="di">{t("agents.memory.none")}</Text>
  {:else}
    <DataTable label={t("agents.tab.memory")} {columns} rows={found.items} rowKey={(hit) => hit.key}>
      {#snippet cell(hit: MemoryHit, key: string)}
        <Text tone={key === "title" ? "fg" : "mu"} size="sm" truncate>
          {key === "key" ? hit.key : key === "kind" ? hit.kind : hit.title}
        </Text>
      {/snippet}
    </DataTable>
  {/if}
</Stack>
