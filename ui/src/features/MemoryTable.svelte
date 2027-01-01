<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  ActionMenu,
  Button,
  Card,
  Chip,
  type DataColumn,
  DataTable,
  FileText,
  Notice,
  RowPick,
  SearchField,
  Segmented,
  Stack,
  Text,
  TrashGlyph,
} from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { plainCount } from "../model/galleryText";
import type { Listing } from "../model/listing";
import {
  changedText,
  foundMemories,
  type Memory,
  type MemoryList,
  type MemoryReach,
  memoryReaches,
  memoryTypeText,
  reachedMemories,
  reachText,
} from "../model/memoryList";
import { loadMemorySearch, type MemoryHit, scheduleMemorySearch } from "../model/memorySearch";

interface Props {
  list: MemoryList;
  daemonOnline: boolean;
  onopen: (memory: Memory) => void;
  onforget: (memory: Memory) => void;
}

const pageSize = 50;
const kindTones = new Map<string, "warn" | "ok">([["feedback", "warn"], ["project", "ok"]]);

let { list, daemonOnline, onopen, onforget }: Props = $props();

const { language, t } = useLocale();
let reach = $state<MemoryReach>("all");
let query = $state("");
let found = $state<Listing<MemoryHit> | null>(null);
let shownCount = $state(pageSize);
const searched = $derived(query.trim());
const hits = $derived(found?.ok ? found.items : []);
const matching = $derived(reachedMemories(searched === "" ? list.memories : foundMemories(list.memories, hits), reach));
const shown = $derived(matching.slice(0, shownCount));
const remaining = $derived(Math.min(pageSize, matching.length - shown.length));
const columns: DataColumn[] = $derived([
  { key: "kind", label: t("memory.column.type"), width: "12%", compactWidth: "var(--size-96)" },
  { key: "memory", label: t("memory.column.memory"), width: "46%", compactWidth: "auto" },
  { key: "reach", label: t("memory.column.scope"), width: "14%", hideWhenCompact: true },
  { key: "recalls", label: t("memory.column.recalls"), width: "9%", hideWhenCompact: true },
  { key: "changed", label: t("memory.column.changed"), width: "13%", hideWhenCompact: true },
  { key: "actions", label: "", width: "6%", compactWidth: "12%" },
]);

function recallsText(memory: Memory): string {
  return memory.recalls === null ? "" : plainCount(memory.recalls, language);
}

function changeText(memory: Memory): string {
  return memory.changedAt === null ? "" : changedText(memory.changedAt, Date.now(), t);
}

function factsText(memory: Memory): string {
  const recalls = recallsText(memory);
  return [reachText(memory, t), recalls === "" ? "" : t("memory.recalls", { count: recalls }), changeText(memory)]
    .filter((fact) => fact !== "")
    .join(" · ");
}

$effect(() => {
  const text = searched;
  void list;
  if (text === "" || !daemonOnline) {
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

$effect(() => {
  void searched;
  found = null;
  shownCount = pageSize;
});
</script>

<Card bare clip wrapHead fid="memory-table" label={t("memory.table.title")}>
  {#snippet header()}
    <Text size="md" weight={500} tone="fg" grow>{t("memory.table.title")}</Text>
    <Segmented label={t("memory.reach.label")} options={memoryReaches.map((value) => ({ value, label: t(`memory.reach.${value}`) }))} value={reach} onselect={(next) => { reach = next; shownCount = pageSize; }} />
    <SearchField bind:value={query} label={t("memory.search.label")} placeholder={t("memory.search.short")} width={180} iconSize={12} />
  {/snippet}
  {#if searched !== "" && found === null}
    <Text as="p" size="sm" tone="di" role="status" paddingCss="var(--space-12) var(--space-14)">{t(daemonOnline ? "memory.search.loading" : "memory.offline")}</Text>
  {:else if searched !== "" && found?.ok === false}
    <Stack paddingCss="var(--space-12) var(--space-14)">
      <Notice lead={failureLead(found.failure, t)} detail={failureDetail(found.failure, t)} />
    </Stack>
  {:else if matching.length === 0}
    <Text as="p" size="sm" tone="di" role="status" paddingCss="var(--space-12) var(--space-14)">
      {t(searched !== "" ? "memory.search.none" : list.memories.length === 0 ? "memory.table.none" : "memory.table.noneReached")}
    </Text>
  {:else}
    <DataTable label={t("memory.table.title")} {columns} rows={shown} rowKey={(memory) => memory.key} selectedKey="" tightRows compactMaxWidth={720}>
      {#snippet cell(memory: Memory, key: string, compact: boolean)}
        {#if key === "kind"}
          {@const tone = kindTones.get(memory.kind)}
          {#if memory.kind !== ""}
            <Chip tone={tone ?? "neutral"} outline={tone === undefined}>{memoryTypeText(memory.kind, t)}</Chip>
          {/if}
        {:else if key === "memory"}
          <Stack minWidthCss="0">
            <RowPick label={t("memory.action.openNamed", { title: memory.title })} onclick={() => onopen(memory)}>
              <Text size="md" tone="fg" truncate>{memory.title}</Text>
            </RowPick>
            {#if memory.summary !== ""}
              <Text size="caption" tone="di" truncate>{memory.summary}</Text>
            {/if}
            {#if compact}
              <Text size="caption" tone="di" truncate numeric>{factsText(memory)}</Text>
            {/if}
          </Stack>
        {:else if key === "reach"}
          <Text size="md" tone="mu" truncate>{reachText(memory, t)}</Text>
        {:else if key === "recalls"}
          <Text size="md" tone="mu" numeric>{recallsText(memory)}</Text>
        {:else if key === "changed"}
          <Text size="md" tone="di" truncate>{changeText(memory)}</Text>
        {:else}
          <Stack direction="row" justify="end">
            <ActionMenu
              fixed
              size="sm"
              glyphSize={14}
              label={t("memory.action.label", { title: memory.title })}
              actions={[
                { label: t("memory.action.open"), glyph: FileText, onselect: () => onopen(memory) },
                { label: t("memory.action.forget"), glyph: TrashGlyph, disabled: !daemonOnline, onselect: () => onforget(memory) },
              ]}
            />
          </Stack>
        {/if}
      {/snippet}
    </DataTable>
    {#if remaining > 0}
      <Stack direction="row" justify="center" divided paddingCss="var(--space-8) var(--space-14)">
        <Button variant="ghost" size="sm" onclick={() => { shownCount += pageSize; }}>{t("memory.table.more", { count: remaining })}</Button>
      </Stack>
    {/if}
  {/if}
  {#if list.truncated}
    <Stack divided paddingCss="var(--space-10) var(--space-14)">
      <Text size="sm" tone="di">{t("memory.table.partial", { count: plainCount(list.memories.length, language), total: plainCount(list.total, language) })}</Text>
    </Stack>
  {/if}
</Card>
