<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Card,
  Check,
  Chip,
  type DataColumn,
  DataTable,
  Dialog,
  ExternalLink,
  Hx,
  Icon,
  IconButton,
  Spacer,
  Text,
} from "../lib/ui";
import { inlineRuns } from "../model/markdown";
import { fitsEvenColumns, previewRows, type ReplyCell, type ReplyTable } from "../model/replyTable";
import RichRuns from "./RichRuns.svelte";

interface Props {
  table: ReplyTable;
}

interface TableRow {
  key: string;
  cells: ReplyCell[];
}

let { table }: Props = $props();

const leadingColumnPercent = 36;
const { t } = useLocale();
let enlarged = $state(false);
const even = $derived(fitsEvenColumns(table));
const label = $derived(table.title === "" ? t("turn.tableLabel") : table.title);
const headed = $derived(table.title !== "" || table.artifact !== null);
const rowCount = $derived(
  t(table.rows.length === 1 ? "turn.tableRow" : "turn.tableRows", { count: table.rows.length }),
);
const columns = $derived.by((): DataColumn[] => {
  const shared = (100 - leadingColumnPercent) / Math.max(1, table.columns.length - 1);
  return table.columns.map((name, index) => ({
    key: `${index}`,
    label: name,
    width: even ? `${index === 0 ? leadingColumnPercent : shared}%` : undefined,
  }));
});

function keyed(rows: ReplyCell[][]): TableRow[] {
  return rows.map((cells, index) => ({ key: `${index}`, cells }));
}
</script>

{#snippet head()}
  {#if table.artifact !== null}<Hx>{table.artifact}</Hx>{/if}
  <Text size="md" weight={500} tone="fg" truncate>{table.title}</Text>
  <Spacer />
  <Text size="xs" weight={500} tone="di">{rowCount}</Text>
  {#if table.artifact !== null}
    <IconButton size="sm" glyph={ExternalLink} label={t("turn.tableEnlarge")} onclick={() => (enlarged = true)} />
  {/if}
{/snippet}

{#snippet grid(rows: ReplyCell[][])}
  <DataTable {label} {columns} rows={keyed(rows)} rowKey={(row) => row.key} wrap={!even} compactWrap={even}>
    {#snippet cell(row: TableRow, key: string)}
      {@const value = row.cells[Number(key)]}
      {#if value?.kind === "flag"}
        {#if value.on}
          <Icon glyph={Check} size={13} tone="sage" label={t("turn.tableCheck")} />
        {:else}
          <Text size="md" tone="di">{t("turn.tableNo")}</Text>
        {/if}
      {:else if value?.kind === "verdict"}
        <Chip tone={value.tone}>{value.text}</Chip>
      {:else if value !== undefined}
        {@const parts = inlineRuns(value.text)}
        {#if parts.length === 1 && parts[0]?.kind === "code"}
          <Text as="div" size="caption" mono tone="tx" truncate={even}>{parts[0].text}</Text>
        {:else}
          <Text size="md" tone="tx"><RichRuns {parts} /></Text>
        {/if}
      {/if}
    {/snippet}
  </DataTable>
{/snippet}

<Card bare clip header={headed ? head : undefined}>
  {@render grid(previewRows(table))}
</Card>
{#if enlarged}
  <Dialog title={label} closeLabel={t("turn.tableClose")} onclose={() => (enlarged = false)}>
    <Card bare clip>
      {@render grid(table.rows)}
    </Card>
  </Dialog>
{/if}
