<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Bars,
  Button,
  Card,
  Chip,
  Circle,
  CircleAlert,
  CircleDashed,
  CirclePause,
  type DataColumn,
  DataTable,
  Grid,
  Icon,
  type IconGlyph,
  IconGroup,
  LiveStatus,
  LoaderCircle,
  Pane,
  Progress,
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
  claudeQuotaOf,
  costText,
  type FleetFilter,
  type FleetRow,
  type FleetSort,
  type FleetSortKey,
  type FleetSurface,
  filterRows,
  fleetFilters,
  fleetRows,
  fleetSurfaces,
  fleetTotals,
  gatewayStrip,
  oldestWaitText,
  sortRows,
  spendText,
  surfaceRows,
  toggleSort,
} from "../model/fleet";
import { formatDollars } from "../model/format";
import type { BadgeKind } from "../model/groups";
import { hostTable, loadRatio, loadText, sessionsOnHost } from "../model/hosts";
import { sessionsAwaitingApproval } from "../model/overview";
import { vendorName } from "../model/providers";
import { linkSchedules, scheduleCadence, scheduleTargetName } from "../model/schedules";
import { barHeight, lastBuckets, vendorTotals } from "../model/spend";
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
let surface = $state<FleetSurface>("all");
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
const linkedSchedules = $derived(
  linkSchedules(workspace.schedules, new Set(rows.map((row) => row.name))),
);
const scheduledSessions = $derived(
  new Set(linkedSchedules.flatMap((entry) => (entry.session === null ? [] : [entry.session]))),
);
const visible = $derived(
  sortRows(filterRows(surfaceRows(rows, surface, scheduledSessions), filter, query), sort),
);
const quota = $derived(claudeQuotaOf(workspace.usageLimits));
const oldestWait = $derived(
  oldestWaitText(workspace.approvals, rows, workspace.approvalsReadAt, workspace.now, t),
);

const hostCards = $derived(
  hostTable(workspace.hostRows).map((host) => ({
    host,
    sessions: sessionsOnHost(host, rows.map((row) => row.session.host)),
  })),
);

const spendBuckets = $derived(lastBuckets(workspace.dailySpend?.buckets ?? [], 8));
const spendVendors = $derived(vendorTotals(workspace.dailySpend?.accounts ?? []));
const spendStart = $derived(spendBuckets.at(0));

function gibText(bytes: number): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 0 }).format(bytes / 1024 ** 3);
}

function hourText(instant: number): string {
  return new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" }).format(instant);
}

const filterLabel: Record<FleetFilter, MessageKey> = {
  all: "fleet.filter.all",
  working: "fleet.filter.working",
  awaiting: "fleet.filter.awaiting",
  paused: "fleet.filter.paused",
  archived: "fleet.filter.archived",
  idle: "status.idle",
};

const surfaceOptions = $derived(
  fleetSurfaces.map((option) => ({
    value: option,
    label: `${t(surfaceLabel[option])} ${surfaceRows(rows, option, scheduledSessions).length}`,
  })),
);

const surfaceLabel: Record<FleetSurface, MessageKey> = {
  all: "fleet.filter.all",
  app: "fleet.surface.app",
  discord: "fleet.surface.discord",
  telegram: "fleet.surface.telegram",
  schedules: "fleet.surface.schedules",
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

const sortableColumns: Record<"title" | "kind" | "model" | "cost", SortableColumn> = {
  title: { key: "title", label: "fleet.col.title" },
  kind: { key: "kind", label: "fleet.col.kind", width: "160px" },
  model: { key: "model", label: "fleet.col.model", width: "18%" },
  cost: { key: "cost", label: "fleet.col.cost", width: "96px" },
};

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
  columnOf(sortableColumns.title),
  columnOf(sortableColumns.kind),
  columnOf(sortableColumns.model),
  { key: "host", label: t("fleet.col.host"), width: "10%", hideWhenCompact: true },
  { key: "gateways", label: t("fleet.col.gateways"), width: "64px" },
  { key: "branch", label: t("fleet.col.branch"), width: "16%", hideWhenCompact: true },
  columnOf(sortableColumns.cost),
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
    <Stack direction="row" gap={2} align="center">
      {#if row.vendor !== null}
        <Text size="xs" tone="di" title={vendorName(row.vendor)}>{vendorName(row.vendor)}</Text>
        <Text size="xs" tone="di">·</Text>
      {/if}
      <Text size="xs" tone="di" mono title={row.model}>{row.model}</Text>
    </Stack>
  {:else if key === "host"}
    <Text size="xs" tone="di" mono>{row.session.host === "" ? t("fleet.host.local") : row.session.host}</Text>
  {:else if key === "branch"}
    <Text size="xs" tone="di" mono title={row.session.branch}>{row.session.branch}</Text>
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
      <Segmented
        label={t("fleet.surface.label")}
        options={surfaceOptions}
        value={surface}
        onselect={(option) => {
          surface = option;
        }}
      />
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
      {#if quota !== null}
        <Card>
          <Text size="xl" weight={600} numeric>{quota.usedPercent} %</Text>
          <Text size="xs" tone="di">{t("fleet.kpi.quota")}</Text>
          <Text size="xs" tone="di">{quota.account}, {t(`fleet.window.${quota.window}`)}</Text>
        </Card>
      {/if}
    </Stack>
    {#if workspace.approvals.length > 0 || hostCards.length > 0 || workspace.dailySpend !== null}
      <Grid wide>
        {#if workspace.approvals.length > 0}
          <Card tone="warn">
            <Text as="h3" size="md" weight={600}>{t("fleet.approvals.title", { count: workspace.approvals.length })}</Text>
            {#each workspace.approvals as approval (approval.id)}
              {@const notice = workspace.approvalNotice?.id === approval.id ? workspace.approvalNotice.notice : null}
              {@const noticeText = notice === null ? null : notice.kind === "refused" ? notice.reason : t(`failure.${notice.failure.code}`)}
              <Text size="xs" mono>{approval.session} · {approval.tool}</Text>
              <Text size="xs" tone="di">{approval.subject}</Text>
              <Stack direction="row" gap={2} align="center" wrap>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={workspace.answeringApproval !== null || !workspace.online}
                  onclick={() => workspace.answerApproval(approval, "once")}>{t("approval.allow")}</Button
                >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={workspace.answeringApproval !== null || !workspace.online}
                  onclick={() => workspace.answerApproval(approval, "deny")}>{t("approval.deny")}</Button
                >
                {#if !workspace.online}
                  <Chip>{t("daemon.offlineChip")}</Chip>
                  <Text size="xs" tone="warn">{t("fleet.approvals.offline")}</Text>
                {/if}
              </Stack>
              {#if noticeText}
                <LiveStatus message={noticeText} glyph={CircleAlert} tone="err" />
              {/if}
            {/each}
          </Card>
        {/if}
        {#if hostCards.length > 0}
          <Stack direction="column" gap={2}>
            <Text as="h3" size="md" weight={600}>{t("fleet.hosts.title")}</Text>
            <Stack direction="row" gap={3} wrap>
              {#each hostCards as card (card.host.name)}
                <Card>
                  <Text size="sm" weight={600} mono>{card.host.name}</Text>
                  {#if card.host.local}
                    <Text size="xs" tone="di">{t("fleet.hosts.localHint")}</Text>
                  {/if}
                  <Text size="xs" tone="di" numeric>{t(card.sessions === 1 ? "fleet.hosts.sessions.one" : "fleet.hosts.sessions.many", { count: card.sessions })}</Text>
                  {#if card.host.load !== null}
                    <Stack direction="row" gap={2} align="center">
                      {#if loadRatio(card.host) !== null}
                        <Progress value={loadRatio(card.host) ?? 0} label={t("fleet.hosts.loadMeter")} width={72} fill="mu" />
                      {/if}
                      <Text size="xs" tone="di" numeric>{t("fleet.hosts.load", { load: loadText(card.host, language) ?? "" })}</Text>
                    </Stack>
                  {/if}
                  {#if card.host.cores !== null}
                    <Text size="xs" tone="di" numeric>{t(card.host.cores === 1 ? "fleet.hosts.cores.one" : "fleet.hosts.cores.many", { count: card.host.cores })}</Text>
                  {/if}
                  {#if card.host.memoryBytes !== null}
                    <Text size="xs" tone="di" numeric>{t("fleet.hosts.ram", { gib: gibText(card.host.memoryBytes) })}</Text>
                  {/if}
                </Card>
              {/each}
            </Stack>
          </Stack>
        {/if}
        {#if workspace.dailySpend !== null}
          <Card>
            <Stack direction="row" gap={3} align="baseline" wrap>
              <Text as="h3" size="md" weight={600}>{t("fleet.spend.title")}</Text>
              <Text size="xl" weight={600} numeric>{spendText(workspace.spend24h, language, t)}</Text>
              <Text size="xs" tone="di">{t("fleet.spend.window")}</Text>
            </Stack>
            {#each workspace.dailySpend?.gaps ?? [] as gap (gap.key)}
              <Text size="xs" tone="warn">{t(gap.key, gap.params)}</Text>
            {/each}
            {#if spendBuckets.length === 0}
              <Text size="xs" tone="di">{t("fleet.spend.empty")}</Text>
            {:else}
              <Bars
                label={t("fleet.spend.title")}
                bars={spendBuckets.map((bucket) => ({
                  height: barHeight(bucket.cost, spendBuckets),
                  title: formatDollars(language, bucket.cost),
                }))}
              />
              <Stack direction="row" gap={2} align="center">
                {#if spendStart !== undefined}
                  <Text size="xs" tone="di" numeric>{hourText(spendStart.startsAt)}</Text>
                {/if}
                <Spacer />
                <Text size="xs" tone="di">{t("fleet.spend.axisNow")}</Text>
              </Stack>
            {/if}
            {#each spendVendors as vendor (vendor.vendor)}
              <Stack direction="row" gap={2} align="center">
                <Text size="xs" tone="di">{vendorName(vendor.vendor)}</Text>
                <Text size="xs" tone="di" numeric>{t(vendor.accounts === 1 ? "fleet.spend.accounts.one" : "fleet.spend.accounts.many", { count: vendor.accounts })}</Text>
                <Spacer />
                <Text size="xs" tone="di" numeric>{formatDollars(language, vendor.cost)}</Text>
              </Stack>
            {/each}
          </Card>
        {/if}
      </Grid>
    {/if}
    {#if linkedSchedules.length > 0}
      <Stack direction="column" gap={2}>
        <Text as="h3" size="md" weight={600}>{t("fleet.schedules.title", { count: linkedSchedules.length })}</Text>
        {#each linkedSchedules as entry (entry.schedule.name)}
          <Stack direction="row" gap={3} align="center" wrap>
            <Text size="sm" mono>{entry.schedule.name}</Text>
            <Text size="xs" tone="di" mono>{scheduleCadence(entry.schedule)}</Text>
            <Text size="xs" tone="di" mono>{scheduleTargetName(entry.schedule)}</Text>
            {#if entry.schedule.paused}
              <Text size="xs" tone="warn">{t("fleet.schedules.paused")}</Text>
            {/if}
            <Spacer />
            {#if entry.session !== null}
              {@const session = entry.session}
              <Button variant="ghost" size="sm" onclick={() => onopen(session)}>{t("fleet.schedules.open")}</Button>
            {:else}
              <Text size="xs" tone="di">{t("fleet.schedules.unlinked")}</Text>
            {/if}
          </Stack>
        {/each}
      </Stack>
    {/if}
    <Stack direction="row" gap={3} align="center" wrap>
      <Text as="h3" size="md" weight={600}>{t("fleet.sessionsTable")}</Text>
      <Spacer />
      <Segmented
        label={t("fleet.filter.label")}
        options={filterOptions}
        value={filter}
        onselect={(option) => {
          filter = option;
        }}
      />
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
        compactMaxWidth={900}
        onsort={(key) => sortBy(key as FleetSortKey)}
      />
    {/if}
  </Stack>
</Pane>
