<script lang="ts">
import { useLocale } from "../i18n/context";
import { type DataColumn, DataTable, Notice, SearchField, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { Listing } from "../model/listing";
import { loadMemorySearch, type MemoryHit, memoryKindText, scheduleMemorySearch } from "../model/memorySearch";

const { language, t } = useLocale();
let query = $state(fixtureOverlay()?.agentMemoryQuery ?? "");
let found = $state<Listing<MemoryHit> | null>(null);
const searched = $derived(query.trim());
const columns = $derived<DataColumn[]>([
  { key: "key", label: t("agents.memory.column.key"), width: "36%" },
  { key: "kind", label: t("agents.memory.column.kind"), width: "var(--size-110)" },
  { key: "title", label: t("agents.memory.column.title") },
]);

$effect(() => {
  const text = searched;
  if (text === "") {
    found = null;
    return;
  }
  let stale = false;
  const cancel = scheduleMemorySearch(() => {
    void loadMemorySearch(language, text).then((listing) => {
      if (!stale) {
        found = listing;
      }
    });
  });
  return () => {
    stale = true;
    cancel();
  };
});
</script>

<Stack direction="column" gap={3} paddingCss="var(--space-16) var(--space-20)" grow>
  <SearchField fid="agent-memory-search" bind:value={query} label={t("agents.memory.searchLabel")} placeholder={t("agents.memory.search")} />
  <Text size="xs" tone="di">{t("agents.scope.memory")}</Text>
  {#if searched === ""}
    <Text tone="di">{t("agents.memory.hint")}</Text>
  {:else if found === null}
    <Text tone="di">{t("agents.loading")}</Text>
  {:else if !found.ok}
    <Notice
      lead={failureLead(found.failure, t)}
      detail={failureDetail(found.failure, t)}
    />
  {:else if found.items.length === 0}
    <Text tone="di">{t("agents.memory.none")}</Text>
  {:else}
    <DataTable label={t("agents.tab.memory")} {columns} wrap fid="agent-memory" rows={found.items} rowKey={(hit) => hit.key}>
      {#snippet cell(hit: MemoryHit, key: string)}
        <Text tone={key === "title" ? "fg" : "mu"} size="sm">
          {key === "key" ? hit.key : key === "kind" ? memoryKindText(hit.kind, t) : hit.title}
        </Text>
      {/snippet}
    </DataTable>
  {/if}
</Stack>
