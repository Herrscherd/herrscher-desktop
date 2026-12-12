<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Circle,
  CircleAlert,
  CircleDashed,
  CirclePause,
  type DataColumn,
  DataTable,
  Icon,
  type IconGlyph,
  IconGroup,
  LoaderCircle,
  Pane,
  Radio,
  SearchField,
  Segmented,
  Spacer,
  Stack,
  StatusMark,
  Text,
  type Tone,
} from "../lib/ui";
import {
  activityText,
  awaitingAgeText,
  costText,
  type FleetFilter,
  type FleetRow,
  type FleetSort,
  type FleetSortKey,
  filterRows,
  fleetFilters,
  fleetRows,
  fleetTotals,
  gatewayStrip,
  oldestWaitText,
  sortRows,
  spendText,
  toggleSort,
} from "../model/fleet";
import type { BadgeKind } from "../model/groups";
import { sessionsAwaitingApproval } from "../model/overview";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  onopen: (name: string) => void;
  onnew: () => void;
}

interface SortableColumn {
  key: FleetSortKey;
  label: MessageKey;
  width?: string;
  compactWidth?: string;
  hideWhenCompact?: boolean;
}

let { workspace, onopen, onnew }: Props = $props();

const { language, t } = useLocale();
let filter = $state<FleetFilter>("all");
let query = $state("");
let sort = $state<FleetSort>({ key: "kind", direction: "ascending" });

const rows = $derived(
  fleetRows(workspace.sessions, {
    overviews: workspace.overviews,
    infos: workspace.sessionInfos,
    awaiting: sessionsAwaitingApproval(workspace.approvals),
  }),
);
const totals = $derived(fleetTotals(rows));
const visible = $derived(sortRows(filterRows(rows, filter, query), sort));
const oldestWait = $derived(
  oldestWaitText(workspace.approvals, rows, workspace.approvalsReadAt, workspace.now, t),
);

const filterLabel: Record<FleetFilter, MessageKey> = {
  all: "fleet.filter.all",
  working: "fleet.filter.working",
  awaiting: "fleet.filter.awaiting",
  paused: "fleet.filter.paused",
  archived: "fleet.filter.archived",
  idle: "status.idle",
};

const filterOptions = $derived(
  fleetFilters.map((option) => ({ value: option, label: `${t(filterLabel[option])} ${countOf(option)}` })),
);

const kindLook: Record<BadgeKind, { label: MessageKey; glyph: IconGlyph; tone: Tone; spin?: boolean }> = {
  awaiting: { label: "badge.awaiting", glyph: CircleAlert, tone: "warn" },
  working: { label: "status.running", glyph: LoaderCircle, tone: "info", spin: true },
  idle: { label: "status.idle", glyph: Circle, tone: "di" },
  paused: { label: "status.paused", glyph: CirclePause, tone: "warn" },
  archived: { label: "status.archived", glyph: CircleDashed, tone: "di" },
};

const sortableColumns: SortableColumn[] = [
  { key: "title", label: "fleet.col.title" },
  { key: "kind", label: "fleet.col.kind", width: "160px", compactWidth: "60px" },
  { key: "model", label: "fleet.col.model", width: "16%", compactWidth: "66px" },
  { key: "cost", label: "fleet.col.cost", width: "118px" },
];

function columnOf(column: SortableColumn): DataColumn {
  return {
    key: column.key,
    label: t(column.label),
    sort: column.key === sort.key ? sort.direction : "none",
    width: column.width,
    compactWidth: column.compactWidth,
    hideWhenCompact: column.hideWhenCompact,
  };
}

const columns = $derived<DataColumn[]>([
  ...sortableColumns.map(columnOf),
  { key: "gateways", label: t("fleet.col.gateways"), width: "84px" },
]);

function countOf(kind: FleetFilter): number {
  return kind === "all" ? totals.sessions : totals.byKind[kind];
}

function sortBy(key: FleetSortKey) {
  sort = toggleSort(sort, key);
}
</script>

{#snippet cell(row: FleetRow, key: string, compact: boolean)}
  {#if key === "title"}
    <Button variant="ghost" size="sm" title={row.title} onclick={() => onopen(row.name)}>{row.title}</Button>
  {:else if key === "kind"}
    {@const look = kindLook[row.kind]}
    <Stack direction="row" gap={2} align="center">
      <StatusMark
        glyph={look.glyph}
        tone={look.tone}
        textTone={look.tone === "info" ? "info" : "tx"}
        spin={look.spin ?? false}
        label={t(look.label)}
        {compact}
      />
      {#if !compact}
        <Text size="xs" tone="di" numeric>
          {row.kind === "awaiting"
            ? awaitingAgeText(row.name, workspace.approvals, workspace.approvalsReadAt, workspace.now, t)
            : activityText(row, workspace.daemonNow, language, t)}
        </Text>
      {/if}
    </Stack>
  {:else if key === "model"}
    <Text size="xs" tone="di" mono title={row.model}>{row.model}</Text>
  {:else if key === "cost"}
    <Text size="xs" tone="di" numeric>{costText(row, language)}</Text>
  {:else}
    {@const strip = gatewayStrip(row.gateways)}
    {@const list = row.gateways.length === 0 ? undefined : t("fleet.gateways.list", { names: row.gateways.join(", ") })}
    <IconGroup label={list}>
      {#each strip.shown as gateway (gateway)}
        <Icon glyph={Radio} size={12} tone="di" />
      {/each}
      {#if strip.hidden > 0}
        <Text size="xs" tone="di" numeric>+{strip.hidden}</Text>
      {/if}
    </IconGroup>
  {/if}
{/snippet}

<Pane label={t("fleet.label")}>
  {#snippet header()}
    <Stack direction="row" gap={3} align="center" wrap>
      <Text as="h2" size="md" weight={600}>{t("fleet.title")}</Text>
      <Stack direction="row" gap={1} align="center" wrap>
        <Segmented
          label={t("fleet.filter.label")}
          options={filterOptions}
          value={filter}
          onselect={(option) => {
            filter = option;
          }}
        />
      </Stack>
      <Spacer />
      <SearchField
        bind:value={query}
        label={t("sessions.searchLabel")}
        placeholder={t("fleet.search")}
      />
      <Button variant="primary" size="sm" onclick={onnew}>{t("newSession.open")}</Button>
    </Stack>
  {/snippet}
  <Stack direction="column" gap={4} padding={4}>
    <Stack direction="row" gap={3} wrap>
      <Card>
        <Text size="xl" weight={600} numeric>{totals.byKind.working}</Text>
        <Text size="xs" tone="di">
          {t("fleet.kpi.working")} · {t(totals.sessions === 1 ? "fleet.kpi.workingHint.one" : "fleet.kpi.workingHint.many", { count: totals.sessions })}
        </Text>
      </Card>
      <Card tone={totals.byKind.awaiting > 0 ? "warn" : "neutral"}>
        <Text size="xl" weight={600} numeric>{totals.byKind.awaiting}</Text>
        <Text size="xs" tone="di">{t("fleet.kpi.awaiting")}</Text>
        {#if oldestWait !== null}
          <Text size="xs" tone="di" numeric>{oldestWait}</Text>
        {/if}
      </Card>
      <Card>
        <Text size="xl" weight={600} numeric>{spendText(workspace.spend24h, language, t)}</Text>
        <Text size="xs" tone="di">{t("fleet.kpi.spend")}</Text>
      </Card>
    </Stack>
    {#if visible.length === 0}
      <Text tone="di">{rows.length === 0 ? t("fleet.none") : t("fleet.empty")}</Text>
    {:else}
      <DataTable
        label={t("fleet.sessionsTable")}
        {columns}
        rows={visible}
        rowKey={(row) => row.name}
        {cell}
        onsort={(key) => sortBy(key as FleetSortKey)}
      />
    {/if}
  </Stack>
</Pane>
