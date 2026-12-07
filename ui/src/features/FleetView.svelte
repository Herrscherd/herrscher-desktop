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
  LoaderCircle,
  Pane,
  SearchField,
  Spacer,
  Stack,
  Text,
  type Tone,
} from "../lib/ui";
import {
  type FleetFilter,
  type FleetRow,
  type FleetSort,
  type FleetSortKey,
  filterRows,
  fleetFilters,
  fleetRows,
  fleetTotals,
  sortRows,
} from "../model/fleet";
import { formatDollars } from "../model/format";
import type { BadgeKind } from "../model/groups";
import { sessionsAwaitingApproval } from "../model/overview";
import { elapsedSince } from "../model/time";
import type { Workspace } from "../model/workspace.svelte";
import { gatewayGlyph } from "./gateway";

interface Props {
  workspace: Workspace;
  now: number;
  onopen: (name: string) => void;
  onnew: () => void;
}

interface SortableColumn {
  key: FleetSortKey;
  label: MessageKey;
}

let { workspace, now, onopen, onnew }: Props = $props();

const { language, t } = useLocale();
let filter = $state<FleetFilter>("all");
let query = $state("");
let sort = $state<FleetSort>({ key: "activity", direction: "descending" });

const rows = $derived(
  fleetRows(workspace.sessions, {
    overviews: workspace.overviews,
    infos: workspace.sessionInfos,
    awaiting: sessionsAwaitingApproval(workspace.approvals),
  }),
);
const totals = $derived(fleetTotals(rows));
const visible = $derived(sortRows(filterRows(rows, filter, query), sort));

const filterLabel: Record<FleetFilter, MessageKey> = {
  all: "fleet.filter.all",
  working: "fleet.filter.working",
  awaiting: "fleet.filter.awaiting",
  paused: "fleet.filter.paused",
  archived: "fleet.filter.archived",
  idle: "status.idle",
};

const kindLook: Record<BadgeKind, { label: MessageKey; glyph: IconGlyph; tone: Tone; spin?: boolean }> = {
  awaiting: { label: "badge.awaiting", glyph: CircleAlert, tone: "warn" },
  working: { label: "status.running", glyph: LoaderCircle, tone: "info", spin: true },
  idle: { label: "status.idle", glyph: Circle, tone: "di" },
  paused: { label: "status.paused", glyph: CirclePause, tone: "warn" },
  archived: { label: "status.archived", glyph: CircleDashed, tone: "di" },
};

const sortableColumns: SortableColumn[] = [
  { key: "title", label: "fleet.col.title" },
  { key: "kind", label: "fleet.col.kind" },
  { key: "agent", label: "fleet.col.agent" },
  { key: "model", label: "fleet.col.model" },
  { key: "project", label: "fleet.col.project" },
  { key: "cost", label: "fleet.col.cost" },
  { key: "turns", label: "fleet.col.turns" },
  { key: "activity", label: "fleet.col.activity" },
];

function columnOf(column: SortableColumn): DataColumn {
  return {
    key: column.key,
    label: t(column.label),
    sort: column.key === sort.key ? sort.direction : "none",
  };
}

const columns = $derived<DataColumn[]>([
  ...sortableColumns.map(columnOf),
  { key: "gateways", label: t("fleet.col.gateways") },
]);

function countOf(kind: FleetFilter): number {
  return kind === "all" ? totals.sessions : totals.byKind[kind];
}

function toggleSort(key: FleetSortKey) {
  if (sort.key === key) {
    sort = { key, direction: sort.direction === "ascending" ? "descending" : "ascending" };
    return;
  }
  sort = { key, direction: "ascending" };
}

function costText(row: FleetRow): string {
  return row.cost === null ? "" : formatDollars(language, row.cost);
}

function activityText(row: FleetRow): string {
  if (row.activityAt === null) {
    return "";
  }
  const elapsed = elapsedSince(row.activityAt, now);
  return elapsed.unit === "yesterday" ? t("time.yesterday") : t(`time.${elapsed.unit}`, { count: elapsed.count });
}

function spendText(): string {
  return workspace.spend24h === null ? t("fleet.kpi.spendUnknown") : formatDollars(language, workspace.spend24h);
}
</script>

{#snippet cell(row: FleetRow, key: string)}
  {#if key === "title"}
    <Button variant="ghost" size="sm" onclick={() => onopen(row.name)}>{row.title}</Button>
  {:else if key === "kind"}
    {@const look = kindLook[row.kind]}
    <Stack direction="row" gap={2} align="center">
      <Icon glyph={look.glyph} size={12} tone={look.tone} spin={look.spin ?? false} />
      <Text size="xs" tone={look.tone === "info" ? "info" : "tx"}>{t(look.label)}</Text>
    </Stack>
  {:else if key === "agent"}
    <Text size="xs" tone="tx">{row.agent === "" ? t("session.noAgent") : row.agent}</Text>
  {:else if key === "model"}
    <Text size="xs" tone="di" mono>{row.model}</Text>
  {:else if key === "project"}
    <Text size="xs" tone="tx">{row.project === "" ? t("session.noProject") : row.project}</Text>
  {:else if key === "cost"}
    <Text size="xs" tone="di" numeric>{costText(row)}</Text>
  {:else if key === "turns"}
    <Text size="xs" tone="di" numeric>{row.turns ?? ""}</Text>
  {:else if key === "activity"}
    <Text size="xs" tone="di" numeric>{activityText(row)}</Text>
  {:else}
    <Stack direction="row" gap={1} align="center">
      {#each row.gateways as gateway (gateway)}
        <Icon glyph={gatewayGlyph(gateway)} size={12} tone="di" />
      {/each}
    </Stack>
  {/if}
{/snippet}

<Pane label={t("fleet.label")}>
  {#snippet header()}
    <Stack direction="row" gap={3} align="center" wrap>
      <Text as="h2" size="md" weight={600}>{t("fleet.title")}</Text>
      <Stack direction="row" gap={1} align="center" wrap>
        {#each fleetFilters as option (option)}
          <Button
            variant="ghost"
            size="sm"
            pressed={filter === option}
            onclick={() => {
              filter = option;
            }}
          >
            {t(filterLabel[option])} {countOf(option)}
          </Button>
        {/each}
      </Stack>
      <Spacer />
      <SearchField
        bind:value={query}
        label={t("sessions.searchLabel")}
        placeholder={t("fleet.search")}
        shortcutModifier={t("search.shortcutModifier")}
        shortcutKey={t("search.shortcutKey")}
      />
      <Button variant="primary" size="sm" onclick={onnew}>{t("newSession.open")}</Button>
    </Stack>
  {/snippet}
  <Stack direction="column" gap={4} padding={4}>
    <Stack direction="row" gap={3} wrap>
      <Card>
        <Text size="xl" weight={600} numeric>{totals.byKind.working}</Text>
        <Text size="xs" tone="di">
          {t("fleet.kpi.working")} · {t("fleet.kpi.workingHint", { count: totals.sessions })}
        </Text>
      </Card>
      <Card tone={totals.byKind.awaiting > 0 ? "warn" : "neutral"}>
        <Text size="xl" weight={600} numeric>{totals.byKind.awaiting}</Text>
        <Text size="xs" tone="di">{t("fleet.kpi.awaiting")}</Text>
      </Card>
      <Card>
        <Text size="xl" weight={600} numeric>{spendText()}</Text>
        <Text size="xs" tone="di">{t("fleet.kpi.spend")}</Text>
      </Card>
      <Card>
        <Text size="xl" weight={600} numeric>{formatDollars(language, totals.cost)}</Text>
        <Text size="xs" tone="di">{t("fleet.kpi.cost")}</Text>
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
        onsort={(key) => toggleSort(key as FleetSortKey)}
      />
    {/if}
  </Stack>
</Pane>
