<script lang="ts">
import { untrack } from "svelte";
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ariaSortOf,
  Bars,
  Button,
  Card,
  Chip,
  Circle,
  CircleAlert,
  CircleDashed,
  CirclePause,
  CircleQuestionMark,
  Coins,
  type DataColumn,
  DataTable,
  Dot,
  Grid,
  History,
  Icon,
  type IconGlyph,
  IconGroup,
  Kpi,
  Laptop,
  LayoutGrid,
  ListFilter,
  LiveStatus,
  LoaderCircle,
  Monogram,
  Notice,
  Pane,
  Plus,
  Progress,
  SearchField,
  Segmented,
  Server,
  Spacer,
  Stack,
  StatusMark,
  Text,
  type Tone,
} from "../lib/ui";
import { wordInitials } from "../model/agents";
import { detailOrNoDetail, failureDetail, failureLead } from "../model/failure";
import {
  activityText,
  awaitingAgeText,
  costText,
  type FleetFilter,
  type FleetRow,
  type FleetSort,
  type FleetSortKey,
  type FleetSurface,
  filterRows,
  fleetFilters,
  fleetRows,
  fleetSurfacesOf,
  fleetTotals,
  gatewayStrip,
  oldestWaitText,
  quotaHintOf,
  rowVendorText,
  sortRows,
  spendText,
  surfaceKey,
  surfaceRows,
  toggleSort,
  usageQuotaOf,
} from "../model/fleet";
import { formatDollars } from "../model/format";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import type { BadgeKind } from "../model/groups";
import { checkReady, identityLabel, noticeLook, stateChipTone, stateLook } from "../model/health";
import {
  hostState,
  hostTable,
  measuredAgoText,
  measuredLoadRatio,
  measuredLoadText,
  measuredRamPercent,
  reachLookOf,
  sessionsOnHost,
} from "../model/hosts";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import { sessionsAwaitingApproval } from "../model/overview";
import { percentText } from "../model/providers";
import { linkSchedules, scheduleCadence, scheduleTargetName } from "../model/schedules";
import { pullRequestMarkOf, skippedNoticeOf } from "../model/sessions";
import { barHeight, lastBuckets, vendorTotals } from "../model/spend";
import { vendorLabel } from "../model/vendors";
import type { Workspace } from "../model/workspace.svelte";
import BrandMark from "./BrandMark.svelte";

interface Props {
  workspace: Workspace;
  onopen: (name: string) => void;
  onnew: () => void;
  onrules: () => void;
}

interface SortableColumn {
  key: FleetSortKey;
  label: MessageKey;
  width?: string;
  compactWidth?: string;
  hideWhenCompact?: boolean;
}

let { workspace, onopen, onnew, onrules }: Props = $props();

const { language, t } = useLocale();
let filter = $state<FleetFilter>("all");
let surface = $state<FleetSurface>({ kind: "all" });
let gateways = $state<Reading<GatewayCheck[]> | null>(null);
const startGatewayRead = latestRequests();
let query = $state("");
let sort = $state<FleetSort>({ key: "kind", direction: "ascending" });

const rows = $derived(
  fleetRows(workspace.sessions, {
    overviews: workspace.overviews,
    infos: workspace.sessionInfos,
    awaiting: sessionsAwaitingApproval(workspace.approvals),
  }),
);
const gatewayChecks = $derived(gateways?.ok ? gateways.value : []);
const gatewayIssues = $derived(gatewayChecks.filter((gateway) => !checkReady(gateway.state)));
const gatewayFailure = $derived(gateways !== null && !gateways.ok ? gateways.failure : null);
const surfaces = $derived(fleetSurfacesOf(rows, gatewayChecks.map((gateway) => gateway.name)));
const surfaceGone = $derived(
  gateways?.ok === true && !surfaces.some((option) => surfaceKey(option) === surfaceKey(surface)),
);
const visibleSurfaces = $derived(surfaceGone ? [...surfaces, surface] : surfaces);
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
const quota = $derived(usageQuotaOf(workspace.usageLimits));
const oldestWait = $derived(
  oldestWaitText(workspace.approvals, rows, workspace.approvalsReadAt, workspace.now, t),
);

const clock = $derived(workspace.daemonNow ?? workspace.now);

const hostCards = $derived(
  hostTable(workspace.hostRows).map((host) => ({
    host,
    sessions: sessionsOnHost(host, rows.map((row) => row.session.host)),
    reach: reachLookOf(host),
    reachAge: measuredAgoText(host.reachableAt, clock, t),
    loadRatio: measuredLoadRatio(host),
    loadText: measuredLoadText(host, language),
    loadAge: measuredAgoText(host.loadAt, clock, t),
    ramPercent: measuredRamPercent(host),
    resourcesAge: measuredAgoText(host.resourcesAt, clock, t),
  })),
);

const grantedLabel = $derived(
  workspace.grantedToday === null
    ? null
    : workspace.grantedToday === 0
      ? t("fleet.granted.none")
      : t(workspace.grantedToday === 1 ? "fleet.granted.one" : "fleet.granted.many", {
          count: workspace.grantedToday,
        }),
);

const spendBuckets = $derived(lastBuckets(workspace.dailySpend?.buckets ?? [], 12));
const spendVendors = $derived(vendorTotals(workspace.dailySpend?.accounts ?? []));

function gibText(bytes: number): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 0 }).format(bytes / 1024 ** 3);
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
  visibleSurfaces.map((option) => ({
    value: surfaceKey(option),
    label:
      option.kind === "all"
        ? `${surfaceText(option)} ${surfaceRows(rows, option, scheduledSessions).length}`
        : surfaceText(option),
  })),
);

function surfaceText(option: FleetSurface): string {
  switch (option.kind) {
    case "all":
      return t("fleet.filter.all");
    case "app":
      return t("fleet.surface.app");
    case "schedules":
      return t("fleet.surface.schedules");
    case "gateway":
      return gatewayTitle(gatewayChecks, option.name, option.name);
  }
}

function chooseSurface(key: string) {
  surface = visibleSurfaces.find((option) => surfaceKey(option) === key) ?? surface;
}

$effect(() => {
  if (workspace.online) {
    untrack(() => {
      void loadGateways();
    });
  }
});

async function loadGateways() {
  await applyLatest(
    startGatewayRead,
    () => workspace.health.readGatewayChecks(language),
    (next) => {
      gateways = next;
    },
  );
}

const filterOptions = $derived(
  fleetFilters.map((option) => ({ value: option, label: `${t(filterLabel[option])} ${countOf(option)}` })),
);

const kindLook: Record<BadgeKind, { label: MessageKey; glyph: IconGlyph; tone: Tone; spin?: boolean }> = {
  awaiting: { label: "badge.awaiting", glyph: CircleAlert, tone: "warn" },
  working: { label: "status.running", glyph: LoaderCircle, tone: "info", spin: true },
  idle: { label: "status.idle", glyph: Circle, tone: "di" },
  paused: { label: "status.paused", glyph: CirclePause, tone: "warn" },
  archived: { label: "status.archived", glyph: CircleDashed, tone: "di" },
  unknown: { label: "status.unknown", glyph: CircleQuestionMark, tone: "mu" },
};

const sortableColumns: Record<"title" | "kind" | "model" | "cost", SortableColumn> = {
  title: { key: "title", label: "fleet.col.title" },
  kind: { key: "kind", label: "fleet.col.kind", width: "var(--size-160)", compactWidth: "var(--size-76)" },
  model: { key: "model", label: "fleet.col.model", width: "18%", hideWhenCompact: true },
  cost: { key: "cost", label: "fleet.col.cost", width: "var(--size-96)", compactWidth: "var(--size-72)" },
};

function columnOf(column: SortableColumn, activeSort: FleetSort): DataColumn {
  return {
    key: column.key,
    label: t(column.label),
    sort: ariaSortOf(activeSort, column.key),
    width: column.width,
    compactWidth: column.compactWidth,
    hideWhenCompact: column.hideWhenCompact,
  };
}

const columns = $derived<DataColumn[]>([
  columnOf(sortableColumns.title, sort),
  columnOf(sortableColumns.kind, sort),
  columnOf(sortableColumns.model, sort),
  { key: "host", label: t("fleet.col.host"), width: "10%", hideWhenCompact: true },
  { key: "gateways", label: t("fleet.col.gateways"), width: "var(--size-64)", hideWhenCompact: true },
  { key: "branch", label: t("fleet.col.branch"), width: "16%", hideWhenCompact: true },
  columnOf(sortableColumns.cost, sort),
]);

function countOf(kind: FleetFilter): number {
  return kind === "all" ? totals.sessions : totals.byKind[kind];
}

function sortBy(key: FleetSortKey) {
  sort = toggleSort(sort, key);
}

function sortGlyph(key: FleetSortKey): IconGlyph | undefined {
  if (sort.key !== key) {
    return undefined;
  }
  return sort.direction === "ascending" ? ArrowUp : ArrowDown;
}

function sortDescription(key: FleetSortKey): string | undefined {
  if (sort.key !== key) {
    return undefined;
  }
  return t(sort.direction === "ascending" ? "fleet.sort.ascending" : "fleet.sort.descending");
}

function gatewaysOf(session: string): readonly string[] {
  return rows.find((row) => row.name === session)?.gateways ?? [];
}
</script>

{#snippet cell(row: FleetRow, key: string, compact: boolean)}
  {#if key === "title"}
    <Button variant="plain" title={row.title} onclick={() => onopen(row.name)}>
      <Text size="md" truncate>{row.title}</Text>
    </Button>
  {:else if key === "kind"}
    {@const look = kindLook[row.kind]}
    {@const statusTone = row.kind === "awaiting" ? "warn" : look.tone === "info" ? "info" : "tx"}
    {@const showsCiFailed = pullRequestMarkOf(row.session, row.kind === "awaiting")?.showsCiFailed ?? false}
    <Stack direction="row" gap={2} align="center">
      {#if showsCiFailed}
        <Stack direction="row" gapCss="var(--space-4)" align="center">
          <Icon glyph={CircleAlert} size={12} tone="ci-failed" />
          <Text size="md" tone="ci-failed" truncate>{t("row.ciFailed")}</Text>
        </Stack>
      {:else}
        <StatusMark
          glyph={look.glyph}
          tone={look.tone}
          textTone={statusTone}
          textSize="md"
          spin={look.spin ?? false}
          label={t(look.label)}
          {compact}
        />
        {#if !compact}
          <Text size="md" tone={statusTone} numeric>
            {row.kind === "awaiting"
              ? awaitingAgeText(row.name, workspace.approvals, workspace.approvalsReadAt, workspace.now, t)
              : row.kind === "unknown"
                ? t("fleet.readIncomplete")
                : activityText(row, workspace.daemonNow, language, t)}
          </Text>
        {/if}
      {/if}
    </Stack>
  {:else if key === "model"}
    <Stack direction="row" gap={2} align="center">
      {#if row.vendor !== null}
        <Text size="md" tone="mu" title={rowVendorText(row, t)}>{rowVendorText(row, t)}</Text>
        <Text size="md" tone="mu">·</Text>
      {/if}
      <Text size="md" tone="mu" title={row.model}>{row.model}</Text>
    </Stack>
  {:else if key === "host"}
    <Text size="md" tone="mu">{row.session.host === "" ? t("fleet.host.local") : row.session.host}</Text>
  {:else if key === "branch"}
    <Text size="caption" tone="mu" mono title={row.session.branch}>{row.session.branch}</Text>
  {:else if key === "cost"}
    <Text size="md" tone="tx" numeric>{costText(row, language, t)}</Text>
  {:else}
    {@const strip = gatewayStrip(row.gateways)}
    {@const list = row.gateways.length === 0 ? undefined : t("fleet.gateways.list", { names: row.gateways.join(", ") })}
    <IconGroup label={list}>
      {#each strip.shown as gateway (gateway)}
        <BrandMark name={gateway} size="xxs" />
      {/each}
      {#if strip.hidden > 0}
        <Text size="xs" tone="di" numeric>+{strip.hidden}</Text>
      {/if}
    </IconGroup>
  {/if}
{/snippet}

<Pane label={t("fleet.label")} fluidHeader>
  {#snippet header()}
    <Stack direction="row" gap={2} align="center" wrap grow>
      <Icon glyph={LayoutGrid} size={15} tone="mu" />
      <Text as="h2" weight={500} tone="fg">{t("fleet.title")}</Text>
      <Stack direction="row" paddingX={2}>
        <Segmented
          label={t("fleet.surface.label")}
          options={surfaceOptions}
          value={surfaceKey(surface)}
          onselect={chooseSurface}
        />
      </Stack>
      <Spacer />
      <SearchField
        bind:value={query}
        label={t("sessions.searchLabel")}
        placeholder={t("fleet.search")}
        width={220}
      />
      <Button variant="primary" size="sm" icon={Plus} iconSize={13} fid="fleet-new" onclick={onnew}>{t("newSession.open")}</Button>
    </Stack>
  {/snippet}
  <Stack direction="column" gap={3} padding={4} paddingX={5}>
    <Grid gap={3} minColumn={140}>
      <Kpi
        dense
        label={t("fleet.kpi.working")}
        value={totals.byKind.working}
        hint={t(totals.sessions === 1 ? "fleet.kpi.workingHint.one" : "fleet.kpi.workingHint.many", { count: totals.sessions })}
      />
      <Kpi
        dense
        tone={totals.byKind.awaiting > 0 ? "warn" : "neutral"}
        label={t("fleet.kpi.awaiting")}
        value={totals.byKind.awaiting}
        hint={oldestWait ?? undefined}
        hintNumeric
      />
      <Kpi dense label={t("fleet.kpi.spend")} value={spendText(workspace.spend24h, language, t)} />
      {#if quota !== null}
        <Kpi
          dense
          label={t("fleet.kpi.quota")}
          value={percentText(quota.usedPercent, language)}
          hint={quotaHintOf(quota, t)}
        />
      {/if}
    </Grid>
    {#if gatewayFailure !== null}
      <Notice
        lead={failureLead(gatewayFailure, t)}
        detail={failureDetail(gatewayFailure, t)}
      />
    {/if}
    {@const skippedNotice = skippedNoticeOf(workspace.sessionsSkipped)}
    {#if skippedNotice !== null}
      <Notice lead={t(skippedNotice.key, skippedNotice.params)} />
    {/if}
    {#if gatewayIssues.length > 0}
      <Stack direction="row" gap={2} wrap>
        {#each gatewayIssues as gateway (gateway.name)}
          {@const look = stateLook(gateway.state)}
          {@const detailLook = gateway.detail === null ? null : noticeLook(gateway.detail)}
          <Chip tone={stateChipTone(look.tone)} title={detailLook === null ? undefined : t(detailLook.key, detailLook.params)}>
            {t("fleet.gateway.issue", { name: identityLabel(gateway, t), state: t(look.key) })}
          </Chip>
        {/each}
      </Stack>
    {/if}
    <Grid wide gap={3}>
      <Card tone={workspace.approvals.length > 0 ? "warn" : "neutral"} fill bare>
        {#snippet header()}
          <Icon glyph={CircleAlert} size={13} tone={workspace.approvals.length > 0 ? "warn" : "mu"} />
          <Text as="h3" size="md" weight={500} tone="fg">{t("fleet.approvals.title", { count: workspace.approvals.length })}</Text>
        {/snippet}
        <Stack direction="column" gap={2} grow paddingCss="var(--space-12) var(--space-14)">
          {#if workspace.approvals.length === 0}
            <Text size="xs" tone="di">{t("fleet.approvals.none")}</Text>
          {/if}
          {#each workspace.approvals as approval (approval.id)}
              {@const notice = workspace.approvalNotice?.id === approval.id ? workspace.approvalNotice.notice : null}
              {@const noticeText = notice === null ? null : notice.kind === "refused" ? detailOrNoDetail(notice.reason, t) : failureLead(notice.failure, t)}
              <Stack direction="row" gap={2} align="center">
                <Monogram letter={wordInitials(approval.session)} size="sm" />
                <Text size="md" weight={500} tone="fg" truncate>{approval.session}</Text>
                {#each gatewaysOf(approval.session) as gateway (gateway)}
                  <BrandMark name={gateway} size="xxs" />
                {/each}
                <Spacer />
                <Text size="xs" tone="di" numeric>
                  {awaitingAgeText(approval.session, workspace.approvals, workspace.approvalsReadAt, workspace.now, t)}
                </Text>
                <Text size="xs" tone="di">{approval.tool}</Text>
              </Stack>
              <Text size="xs" mono truncate>{approval.subject}</Text>
              <Stack direction="row" gap={2} align="center" wrap>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={workspace.answeringApproval !== null || !workspace.online}
                  onclick={() => workspace.answerApproval(approval, "once")}>{t("approval.allow")}</Button
                >
                <Button
                  variant="ghost"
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
        </Stack>
        <Stack direction="row" gap={2} align="center" paddingCss="var(--space-9) var(--space-12)" marginCss="auto 0 0" divided>
          <Icon glyph={History} size={12} tone="di" />
          {#if grantedLabel !== null}
            <Text size="xs" tone="di" numeric>{grantedLabel}</Text>
          {/if}
          <Spacer />
          <Button variant="ghost" size="sm" iconEnd={ArrowUpRight} iconSize={12} onclick={onrules}>{t("fleet.approvals.rules")}</Button>
        </Stack>
      </Card>
      {#if hostCards.length > 0}
        <Card>
          {#snippet header()}
            <Icon glyph={Server} size={13} tone="mu" />
            <Text as="h3" size="md" weight={500} tone="fg">{t("fleet.hosts.title")}</Text>
          {/snippet}
          {#each hostCards as card (card.host.name)}
            <Stack direction="column" gap={2}>
              <Stack direction="row" gap={2} align="center" wrap>
                <Icon glyph={card.host.local ? Laptop : Server} size={14} tone="mu" />
                <Text size="md" weight={500} tone="fg" mono truncate>{card.host.name}</Text>
                <Dot tone={hostState(card.host, workspace.online) === "offline" ? "idle" : "ok"} />
                {#if card.reach !== null}
                  <Text size="xs" tone={card.reach.tone} wrap="nowrap">{t(card.reach.key)}</Text>
                  <Text size="xs" tone="di" numeric wrap="nowrap">{card.reachAge}</Text>
                {/if}
                {#if card.host.local}
                  <Text size="xs" tone="di" truncate>{t("fleet.hosts.localHint")}</Text>
                {/if}
                <Spacer />
                {#if hostState(card.host, workspace.online) === "offline"}
                  <Text size="xs" tone="mu">{t("fleet.hosts.offline")}</Text>
                {:else}
                  <Text size="xs" tone="mu" numeric wrap="nowrap">{t(card.sessions === 1 ? "fleet.hosts.sessions.one" : "fleet.hosts.sessions.many", { count: card.sessions })}</Text>
                {/if}
              </Stack>
              <Stack direction="column" gap={1}>
                {#if card.loadText !== null}
                  <Stack direction="row" gap={2} align="center">
                    {#if card.loadRatio !== null}
                      <Progress value={card.loadRatio} label={t("fleet.hosts.loadMeter")} width={72} fill="mu" />
                    {/if}
                    <Text size="xs" tone="di" numeric>{t("fleet.hosts.load", { load: card.loadText ?? "" })}</Text>
                    <Text size="xs" tone="di" numeric>{card.loadAge}</Text>
                  </Stack>
                {/if}
                {#if card.ramPercent !== null}
                  <Stack direction="row" gap={2} align="center" marginCss="var(--space-4) 0 0">
                    <Text size="xs" tone="di" width="28px">{t("fleet.hosts.ramMeter")}</Text>
                    <Progress value={card.ramPercent / 100} label={t("fleet.hosts.ramMeter")} grow fill="mu" />
                    <Stack direction="row" justify="end" minWidthCss="var(--space-30)">
                      <Text size="xs" tone="di" numeric>{percentText(card.ramPercent, language)}</Text>
                    </Stack>
                  </Stack>
                {/if}
              </Stack>
              {#if card.resourcesAge !== null}
                <Stack direction="row" gap={3} wrap>
                  {#if card.host.cores !== null}
                    <Text size="xs" tone="di" numeric>{t(card.host.cores === 1 ? "fleet.hosts.cores.one" : "fleet.hosts.cores.many", { count: card.host.cores })}</Text>
                  {/if}
                  {#if card.host.memoryBytes !== null}
                    <Text size="xs" tone="di" numeric>{t("fleet.hosts.ram", { gib: gibText(card.host.memoryBytes) })}</Text>
                  {/if}
                  <Text size="xs" tone="di" numeric>{card.resourcesAge}</Text>
                </Stack>
              {/if}
            </Stack>
          {/each}
        </Card>
      {/if}
      {#if workspace.dailySpend !== null}
        <Card>
          {#snippet header()}
            <Icon glyph={Coins} size={13} tone="mu" />
            <Text as="h3" size="md" weight={500} tone="fg">{t("fleet.spend.title")}</Text>
          {/snippet}
          <Stack direction="row" gap={2} align="baseline" wrap>
            <Text size="xl" weight={600} tone="fg" numeric>{spendText(workspace.spend24h, language, t)}</Text>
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
              height="var(--size-76)"
              bars={spendBuckets.map((bucket) => ({
                height: barHeight(bucket.cost, spendBuckets),
                title: formatDollars(language, bucket.cost),
              }))}
            />
            <Stack direction="row" gap={2} align="center">
              {#if spendBuckets.length > 0}
                <Text size="xs" tone="di" numeric>{t("fleet.spend.hoursAgo", { count: spendBuckets.length })}</Text>
              {/if}
              <Spacer />
              <Text size="xs" tone="di">{t("fleet.spend.axisNow")}</Text>
            </Stack>
          {/if}
          {#each spendVendors as vendor (vendor.vendor)}
            <Stack direction="row" gap={2} align="center">
              <BrandMark name={vendor.vendor} size="sm" />
              <Text size="xs" tone="mu">{vendorLabel(vendor.vendor, t)}</Text>
              <Text size="xs" tone="di" numeric>{t(vendor.accounts === 1 ? "fleet.spend.accounts.one" : "fleet.spend.accounts.many", { count: vendor.accounts })}</Text>
              <Spacer />
              <Text size="xs" tone="mu" numeric>{formatDollars(language, vendor.cost)}</Text>
            </Stack>
          {/each}
        </Card>
      {/if}
    </Grid>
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
    <Card wrapHead>
      {#snippet header()}
        <Text as="h3" size="md" weight={500} tone="fg" minWidth="max-content" fid="fleet-sessions-title">{t("fleet.sessionsTable")}</Text>
        <Spacer />
        <Stack direction="row" gap={2} align="center" wrap paddingCss="var(--space-4)" marginCss="calc(var(--space-4) * -1)">
          <Button
            variant="ghost"
            size="sm"
            icon={ListFilter}
            iconSize={12}
            description={sortDescription("kind")}
            iconEnd={sortGlyph("kind")}
            fid="fleet-sort-kind"
            onclick={() => sortBy("kind")}>{t("fleet.col.kind")}</Button
          >
          <Button
            variant="ghost"
            size="sm"
            icon={sortGlyph("activity") ?? ArrowUp}
            iconSize={12}
            description={sortDescription("activity")}
            fid="fleet-sort-activity"
            onclick={() => sortBy("activity")}>{t("fleet.sort.activity")}</Button
          >
          <Segmented
            label={t("fleet.filter.label")}
            wrap
            options={filterOptions}
            value={filter}
            onselect={(option) => {
              filter = option;
            }}
          />
        </Stack>
      {/snippet}
      {#if visible.length === 0}
        <Text tone="di">
          {surfaceGone
            ? t("fleet.surface.gone", { name: surfaceText(surface) })
            : rows.length === 0
              ? t("fleet.none")
              : t("fleet.empty")}
        </Text>
      {:else}
        <DataTable
          label={t("fleet.sessionsTable")}
          {columns}
          rows={visible}
          rowKey={(row) => row.name}
          {cell}
          compactMaxWidth={900}
        />
      {/if}
    </Card>
  </Stack>
</Pane>
