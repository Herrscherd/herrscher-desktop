<script lang="ts">
import { joinedNames, type MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  ArrowDown,
  ArrowUp,
  ariaSortOf,
  Badge,
  Button,
  Card,
  Chip,
  type DataColumn,
  DataTable,
  Dot,
  FilterButton,
  Grid,
  Icon,
  IconButton,
  type IconGlyph,
  IconGroup,
  Kbd,
  Kpi,
  Laptop,
  LayoutGrid,
  ListFilter,
  Monitor,
  Notice,
  Pane,
  PanelLeft,
  Plus,
  Progress,
  SearchField,
  Segmented,
  Server,
  Shield,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { isTextEntry } from "../lib/ui/listboxPress";
import { gatewayLabel } from "../model/agentProfile";
import { ignoreConsumed } from "../model/consumedKeys";
import { loadModels } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { loadExecutionDefaults } from "../model/executionDefaults";
import { failureDetail, failureLead } from "../model/failure";
import {
  activeRows,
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
  inSidebarOrder,
  oldestWaitText,
  quotaHintOf,
  rowModelText,
  sortRows,
  spendText,
  surfaceKey,
  surfaceRows,
  toggleSort,
  usageQuotaOf,
} from "../model/fleet";
import { formatDollars } from "../model/format";
import { gatewayTitle } from "../model/gateways";
import { checkReady, identityLabel, noticeLook, shortVendorNameOf, stateChipTone, stateLook } from "../model/health";
import type { ModelOption } from "../model/models";
import { projectMarkOf, projectMonogram } from "../model/projects";
import { percentText } from "../model/providers";
import { linkSchedules, scheduleCadence, scheduleTargetName } from "../model/schedules";
import { skippedNoticeOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import BrandMark from "./BrandMark.svelte";
import FleetApprovals from "./FleetApprovals.svelte";
import FleetHosts from "./FleetHosts.svelte";
import FleetSpend from "./FleetSpend.svelte";
import SessionStatus from "./SessionStatus.svelte";

interface Props {
  workspace: Workspace;
  pinned: ReadonlySet<string>;
  sidebarOpen: boolean;
  sidebarOverlay: boolean;
  onshowsidebar: () => void;
  onopen: (name: string) => void;
  onnew: () => void;
  onrules: () => void;
  onhosts: () => void;
}

const activeDotLimit = 8;
const searchKey = "/";

let { workspace, pinned, sidebarOpen, sidebarOverlay, onshowsidebar, onopen, onnew, onrules, onhosts }: Props = $props();

const { language, t } = useLocale();
const vendorName = (vendor: string) => shortVendorNameOf(workspace.health.snapshot, vendor);
let filter = $state<FleetFilter>("all");
let surface = $state<FleetSurface>({ kind: "all" });
let query = $state("");
let sort = $state<FleetSort | null>(null);
let models = $state<ModelOption[]>([]);
let search = $state<HTMLInputElement | null>(null);
const gateways = daemonResource(() => workspace.health.readGatewayChecks(language), { online: () => workspace.online });
const defaults = daemonResource(() => loadExecutionDefaults(language), { online: () => workspace.online });
const dayCap = $derived(defaults.value === null || defaults.value.dayCost <= 0 ? null : defaults.value.dayCost);

$effect(() => {
  if (!workspace.online) {
    return;
  }
  let stale = false;
  void loadModels(language).then((listing) => {
    if (!stale && listing.ok) {
      models = listing.items;
    }
  });
  return () => {
    stale = true;
  };
});

const rows = $derived(
  fleetRows(inSidebarOrder(workspace.sessions, pinned), {
    overviews: workspace.overviews,
    infos: workspace.sessionInfos,
    awaiting: new Set(
      workspace.sessions.map((session) => session.name).filter((name) => workspace.signalsOf(name).awaiting),
    ),
  }),
);
const active = $derived(activeRows(rows));
const gatewayChecks = $derived(gateways.value ?? []);
const gatewayIssues = $derived(gatewayChecks.filter((gateway) => !checkReady(gateway.state)));
const gatewayFailure = $derived(gateways.failure);
const surfaces = $derived(fleetSurfacesOf(rows, gatewayChecks.map((gateway) => gateway.name)));
const surfaceGone = $derived(
  gateways.value !== null && !surfaces.some((option) => surfaceKey(option) === surfaceKey(surface)),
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
  oldestWaitText(workspace.approvals, workspace.approvalsReadAt, workspace.now, t),
);
const capRatio = $derived(
  dayCap === null || workspace.spendToday === null ? null : Math.min(1, workspace.spendToday / dayCap),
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
  fleetFilters.map((option) => ({
    value: option,
    label: `${t(filterLabel[option])} ${option === "all" ? totals.sessions : totals.byKind[option]}`,
  })),
);

const surfaceOptions = $derived(
  visibleSurfaces.map((option) => ({
    value: surfaceKey(option),
    label:
      option.kind === "all"
        ? `${surfaceText(option)} ${surfaceRows(rows, option, scheduledSessions).length}`
        : surfaceText(option),
  })),
);

function gatewayName(name: string): string {
  return gatewayTitle(gatewayChecks, name, gatewayLabel(name));
}

function surfaceText(option: FleetSurface): string {
  switch (option.kind) {
    case "all":
      return t("fleet.filter.all");
    case "app":
      return t("fleet.surface.app");
    case "schedules":
      return t("fleet.surface.schedules");
    case "gateway":
      return gatewayLabel(option.name);
  }
}

function chooseSurface(key: string) {
  surface = visibleSurfaces.find((option) => surfaceKey(option) === key) ?? surface;
}

function sortable(key: FleetSortKey, label: MessageKey, width: string, compactWidth?: string): DataColumn {
  return { key, label: t(label), sort: ariaSortOf(sort, key) ?? "none", width, compactWidth };
}

const columns = $derived<DataColumn[]>([
  sortable("title", "fleet.col.title", "30%", "46%"),
  sortable("kind", "fleet.col.kind", "12%", "34%"),
  { ...sortable("model", "fleet.col.model", "13%"), hideWhenCompact: true },
  { key: "host", label: t("fleet.col.host"), width: "9%", hideWhenCompact: true },
  { key: "gateways", label: t("fleet.col.gateways"), width: "10%", hideWhenCompact: true },
  { key: "branch", label: t("fleet.col.branch"), width: "18%", hideWhenCompact: true },
  { ...sortable("cost", "fleet.col.cost", "8%", "20%"), align: "end" },
]);

function sortBy(key: FleetSortKey) {
  sort = toggleSort(sort, key);
}

const activitySort = $derived(sort?.key === "activity" ? sort.direction : null);
const activityGlyph = $derived<IconGlyph>(activitySort === "descending" ? ArrowDown : ArrowUp);

function focusSearch(event: KeyboardEvent) {
  if (event.key !== searchKey || event.ctrlKey || event.metaKey || event.altKey || isTextEntry(event.target)) {
    return;
  }
  event.preventDefault();
  search?.focus();
}
</script>

<svelte:window onkeydown={ignoreConsumed(focusSearch)} />

{#snippet cell(row: FleetRow, key: string)}
  {#if key === "title"}
    <Stack direction="row" gap={2} align="center">
      <Badge text={projectMonogram(projectMarkOf(row.project, workspace.projects))} />
      <Button variant="plain" truncate title={row.title} onclick={() => onopen(row.name)}>
        <Text size="md" tone="fg" truncate>{row.title}</Text>
      </Button>
    </Stack>
  {:else if key === "kind"}
    <SessionStatus {workspace} session={row.session} size="md" restingLabel={t("fleet.status.resting")} fid={`fleet-status-${row.name}`} />
  {:else if key === "model"}
    {@const model = rowModelText(row, models, vendorName)}
    <Stack direction="row" gapCss="var(--space-4)" align="center">
      {#if row.vendor !== null}
        <BrandMark name={row.vendor} size="logo" />
      {/if}
      <Text size="md" tone="mu" truncate title={model}>{model}</Text>
    </Stack>
  {:else if key === "host"}
    {@const local = row.session.host === ""}
    <Stack direction="row" gapCss="var(--space-4)" align="center">
      <Icon glyph={local ? Laptop : Server} size={12} tone="mu" />
      <Text size="md" tone="mu" truncate>{local ? t("fleet.host.local") : row.session.host}</Text>
    </Stack>
  {:else if key === "branch"}
    <Text size="caption" fontSize="var(--fs-11-5)" tone="mu" mono truncate title={row.session.branch}>{row.session.branch}</Text>
  {:else if key === "cost"}
    <Text size="md" tone="tx" numeric>{costText(row, language, t)}</Text>
  {:else}
    {@const strip = gatewayStrip(row.gateways)}
    <IconGroup label={t("fleet.surfaces.list", { names: joinedNames([...row.gateways.map(gatewayName), t("fleet.surface.app")], language) })}>
      {#each strip.shown as gateway (gateway)}
        <BrandMark name={gateway} size="logo" />
      {/each}
      {#if strip.hidden > 0}
        <Text size="xs" tone="di" numeric>+{strip.hidden}</Text>
      {/if}
      <Icon glyph={Monitor} size={12} tone="di" />
    </IconGroup>
  {/if}
{/snippet}

<Pane label={t("fleet.label")} fluidHeader>
  {#snippet header()}
    {#if !sidebarOpen || sidebarOverlay}
      <IconButton glyph={PanelLeft} label={t("sessions.show")} onclick={onshowsidebar} />
    {/if}
    <Stack direction="row" gap={2} align="center" wrap grow>
      <Icon glyph={LayoutGrid} size={15} tone="mu" />
      <Text as="h2" size="base" weight={500} tone="fg">{t("fleet.title")}</Text>
      <Stack direction="row" marginCss="0 0 0 var(--space-8)">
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
        bind:ref={search}
        label={t("sessions.searchLabel")}
        placeholder={t("fleet.search")}
        width={220}
        iconSize={13}
        raised
      >
        {#snippet hint()}<Kbd decorative>{searchKey}</Kbd>{/snippet}
      </SearchField>
      <Button variant="primary" size="sm" icon={Plus} iconSize={13} iconStrokeWidth={2} fid="fleet-new" onclick={onnew}>{t("newSession.open")}</Button>
    </Stack>
  {/snippet}
  <Stack direction="column" gap={3} grow scrollY padding={4} paddingX={5}>
    <Grid gap={3} minColumn={140}>
      <Kpi
        dense
        label={t("fleet.kpi.working")}
        value={active.length}
        hint={t(totals.sessions === 1 ? "fleet.kpi.workingHint.one" : "fleet.kpi.workingHint.many", { count: totals.sessions })}
      >
        {#snippet trail()}
          <Stack direction="row" gapCss="var(--space-4)" align="center">
            {#each active.slice(0, activeDotLimit) as row (row.name)}
              <Dot tone={row.kind === "awaiting" ? "warn" : "info"} />
            {/each}
          </Stack>
        {/snippet}
      </Kpi>
      <Kpi
        dense
        label={t("fleet.kpi.awaiting")}
        value={workspace.approvals.length}
        hint={oldestWait ?? undefined}
      >
        {#snippet trail()}
          <Icon glyph={Shield} size={14} tone={workspace.approvals.length > 0 ? "warn" : "di"} />
        {/snippet}
      </Kpi>
      <Kpi
        dense
        label={t("fleet.kpi.spend")}
        value={spendText(workspace.spendToday, language, t)}
        hint={dayCap === null ? undefined : t("fleet.kpi.dayCap", { amount: formatDollars(language, dayCap) })}
      >
        {#snippet trail()}
          {#if capRatio !== null}
            <Progress value={capRatio} label={t("fleet.kpi.capMeter")} width={56} fill={capRatio >= 0.9 ? "auto" : "mu"} />
          {/if}
        {/snippet}
      </Kpi>
      {#if quota !== null}
        <Kpi
          dense
          label={t("fleet.kpi.quota", { vendor: vendorName(quota.vendor) })}
          value={percentText(quota.usedPercent, language)}
          hint={quotaHintOf(quota, t)}
        >
          {#snippet trail()}
            <BrandMark name={quota.vendor} size="mini" />
          {/snippet}
        </Kpi>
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
            {t("fleet.gateway.issue", { name: identityLabel(gateway), state: t(look.key) })}
          </Chip>
        {/each}
      </Stack>
    {/if}
    <Grid wide gap={3}>
      <FleetApprovals {workspace} {gatewayChecks} {onrules} />
      <FleetHosts {workspace} sessionHosts={rows.map((row) => row.session.host)} onadd={onhosts} />
      {#if workspace.dailySpend !== null}
        <FleetSpend {vendorName} spend={workspace.dailySpend} limits={workspace.usageLimits} now={workspace.daemonNow ?? workspace.now} />
      {/if}
    </Grid>
    {#if surface.kind === "schedules" && linkedSchedules.length > 0}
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
    <Card bare clip>
      {#snippet header()}
        <Stack grow fid="fleet-sessions-title">
          <Text as="h3" size="md" weight={500} tone="fg" minWidth="max-content">{t("fleet.sessionsTable")}</Text>
        </Stack>
        <FilterButton
          label={t("fleet.filter.label")}
          prefix={t("fleet.col.kind")}
          icon={ListFilter}
          options={filterOptions}
          value={filter}
          resting="all"
          align="end"
          fid="fleet-sort-kind"
          onselect={(option) => {
            filter = option;
          }}
        />
        <Button
          variant="ghost"
          size="sm"
          icon={activityGlyph}
          iconSize={12}
          pressed={activitySort !== null}
          description={activitySort === null ? undefined : t(`fleet.sort.${activitySort}`)}
          fid="fleet-sort-activity"
          onclick={() => sortBy("activity")}>{t("fleet.sort.activity")}</Button
        >
      {/snippet}
      {#if visible.length === 0}
        <Stack paddingCss="var(--space-12) var(--space-14)">
          <Text tone="di">
            {surfaceGone
              ? t("fleet.surface.gone", { name: surfaceText(surface) })
              : rows.length === 0
                ? t("fleet.none")
                : t("fleet.empty")}
          </Text>
        </Stack>
      {:else}
        <DataTable
          label={t("fleet.sessionsTable")}
          {columns}
          rows={visible}
          rowKey={(row) => row.name}
          {cell}
          onsort={(key) => {
            const column = columns.find((candidate) => candidate.key === key);
            if (column?.sort !== undefined) {
              sortBy(key as FleetSortKey);
            }
          }}
          compactMaxWidth={700}
        />
      {/if}
    </Card>
  </Stack>
</Pane>
