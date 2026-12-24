<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Break,
  Button,
  Card,
  Chip,
  type DataColumn,
  DataTable,
  Notice,
  Preformatted,
  Progress,
  Segmented,
  Select,
  type SelectOption,
  SettingRow,
  Stack,
  StackedBar,
  Switch,
  Text,
  TextField,
} from "../lib/ui";
import {
  approvalRuleCommand,
  projectShares,
  ruleDecisionLook,
  ruleOriginKey,
  ruleRemovalCall,
  ruleTargetSegments,
  type ScopedRule,
  spendGaps,
} from "../model/approvals";
import {
  loadScopedApprovalRules,
  loadSpendLastDay,
  loadSpendMonth,
  type UnreadableSession,
} from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { formatDuration } from "../model/duration";
import {
  approvalModeChoices,
  costFromDraft,
  durationSeconds,
  type ExecutionDefaultsChange,
  executionDefaultsWriteCall,
  loadExecutionDefaults,
  waitOptions,
} from "../model/executionDefaults";
import { failureDetail, failureLead } from "../model/failure";
import { formatDollars } from "../model/format";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import RuleRemoveMenu from "./RuleRemoveMenu.svelte";
import SettingsPageHead from "./SettingsPageHead.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

type ApprovalRow =
  | { id: string; kind: "rule"; scoped: ScopedRule }
  | { id: string; kind: "unreadable"; unreadable: UnreadableSession };

let { daemonOnline }: Pick<SettingsPageProps, "daemonOnline"> = $props();
const { language, t } = useLocale();
const rules = daemonResource(() => loadScopedApprovalRules(language), { online: () => daemonOnline });
const spend = daemonResource(() => loadSpendLastDay(language), { online: () => daemonOnline });
const month = daemonResource(() => loadSpendMonth(language), { online: () => daemonOnline });
const execution = daemonResource(() => loadExecutionDefaults(language), { online: () => daemonOnline });
let executionFailure = $state<Failure | null>(null);
let sessionCostEdit = $state<string | null>(null);
let dayCostEdit = $state<string | null>(null);
let removal = $state<Failure | null>(null);
let adding = $state(false);
let projectDetail = $state(false);

const current = $derived(execution.value);
const pageStale = $derived(execution.stale || rules.stale || month.stale || spend.stale);
const sessionCostText = $derived(sessionCostEdit ?? current?.sessionCost.toFixed(2) ?? "");
const dayCostText = $derived(dayCostEdit ?? current?.dayCost.toFixed(2) ?? "");
const daySpent = $derived(spend.value?.cost ?? null);
const monthShares = $derived(month.value === null ? [] : projectShares(month.value));
const shareToneAt = (index: number): "share-1" | "share-2" | "share-3" | "share-4" => {
  switch (index % 4) {
    case 0:
      return "share-1";
    case 1:
      return "share-2";
    case 2:
      return "share-3";
    default:
      return "share-4";
  }
};
const projectSegments = $derived(
  monthShares.map((share, index) => ({ percent: share.percent, tone: shareToneAt(index) })),
);
const modeOptions = $derived(
  approvalModeChoices.map((mode) => ({ value: mode, label: t(`newSession.approval.${mode}`) })),
);
const waitChoices = $derived<SelectOption[]>(
  current === null
    ? []
    : waitOptions(current).map((wait) => ({
        value: wait,
        label: formatDuration(durationSeconds(wait), language, t),
      })),
);

const rows = $derived<ApprovalRow[]>(
  rules.value === null
    ? []
    : [
        ...rules.value.rules.map((scoped, index) => ({ id: `rule-${index}`, kind: "rule" as const, scoped })),
        ...rules.value.unreadable.map((unreadable, index) => ({
          id: `unreadable-${index}`,
          kind: "unreadable" as const,
          unreadable,
        })),
      ],
);
const columns = $derived<DataColumn[]>([
  { key: "action", label: t("approvals.col.action"), width: "15%", compactWidth: "auto" },
  { key: "motif", label: t("approvals.col.motif"), width: "40%", compactWidth: "auto" },
  { key: "scope", label: t("approvals.col.scope"), width: "20%", compactWidth: "auto", hideWhenCompact: true },
  { key: "added", label: t("approvals.col.added"), width: "19%", compactWidth: "auto", hideWhenCompact: true },
  { key: "actions", label: t("approvals.rules.actions"), width: "6%", compactWidth: "auto" },
]);

async function changeExecution(change: ExecutionDefaultsChange, settled: () => void = () => {}) {
  executionFailure = await callFailure(executionDefaultsWriteCall(change), language);
  await execution.reload();
  if (executionFailure === null) {
    settled();
  }
}

function commitSessionCost() {
  if (current === null) {
    return;
  }
  const cost = costFromDraft(sessionCostText, current.sessionCostMax);
  if (cost === null || cost === current.sessionCost) {
    sessionCostEdit = null;
    return;
  }
  void changeExecution({ sessionCost: cost }, () => {
    sessionCostEdit = null;
  });
}

function commitDayCost() {
  if (current === null) {
    return;
  }
  const cost = costFromDraft(dayCostText, current.dayCostMax);
  if (cost === null || cost === current.dayCost) {
    dayCostEdit = null;
    return;
  }
  void changeExecution({ dayCost: cost }, () => {
    dayCostEdit = null;
  });
}

async function removeRule(scoped: ScopedRule) {
  removal = await callFailure(ruleRemovalCall(scoped), language);
  await rules.reload();
}

function scopeLabel(row: ApprovalRow): string {
  if (row.kind === "unreadable") {
    return row.unreadable.session;
  }
  if (row.scoped.origin === "locked") {
    return t("approvals.scope.everywhere");
  }
  return row.scoped.scope.kind === "all" ? t("approvals.scope.allProjects") : row.scoped.scope.name;
}

function originLabel(scoped: ScopedRule): string {
  const key = ruleOriginKey(scoped.origin);
  return key === null ? scoped.origin : t(key);
}

function projectLabel(project: string): string {
  return project === "" ? t("approvals.spend.noProject") : project;
}

function dayProgressText(spent: number, cap: number): string {
  return t("approvals.execution.dayProgress", {
    spent: formatDollars(language, spent),
    cap: formatDollars(language, cap),
  });
}

const dayDescription = $derived(
  current === null || daySpent === null || current.dayCost === 0
    ? t("approvals.execution.dayCostHint")
    : dayProgressText(daySpent, current.dayCost),
);

const projectsDescription = $derived(
  monthShares.length === 0
    ? t("approvals.spend.noProjects")
    : t("approvals.spend.shares", {
        shares: monthShares
          .map((share) => `${projectLabel(share.project)} ${t("approvals.spend.share", { percent: share.percent })}`)
          .join(", "),
      }),
);
</script>

{#snippet modeControl()}
  <Segmented
    wrap
    label={t("approvals.execution.mode")}
    options={modeOptions}
    value={current?.mode}
    onselect={(next) => void changeExecution({ mode: next })}
  />
{/snippet}

{#snippet waitControl()}
  <Select
    framed
    chevron
    width="140px"
    label={t("approvals.execution.wait")}
    groups={[{ label: null, options: waitChoices }]}
    bind:value={() => current?.wait ?? "", (next) => void changeExecution({ wait: next })}
  />
{/snippet}

{#snippet subagentsControl()}
  <Switch
    checked={current?.subagents ?? false}
    label={t("approvals.execution.subagents")}
    disabled={current === null}
    onchange={(next) => void changeExecution({ subagents: next })}
  />
{/snippet}

{#snippet costControl()}
  <TextField
    bind:value={() => sessionCostText, (next) => { sessionCostEdit = next; }}
    width="90px"
    prefix="$"
    inputmode="decimal"
    label={t("approvals.execution.sessionCost")}
    placeholder={t("approvals.execution.noCap")}
    onblur={commitSessionCost}
  />
{/snippet}

{#snippet dayCostControl()}
  <Stack align="center" gap={2}>
    {#if daySpent !== null && current !== null && current.dayCost > 0}
      <Progress decorative width={120} fill="mu" value={daySpent / current.dayCost} label={dayProgressText(daySpent, current.dayCost)} />
    {/if}
    <TextField
      bind:value={() => dayCostText, (next) => { dayCostEdit = next; }}
      width="90px"
      prefix="$"
      inputmode="decimal"
      label={t("approvals.execution.dayCost")}
      placeholder={t("approvals.execution.noCap")}
      onblur={commitDayCost}
    />
  </Stack>
{/snippet}

{#snippet projectsControl()}
  {#if monthShares.length > 0}
    <Stack align="center" gap={2}>
      <StackedBar fid="approvals-projects" label={t("approvals.spend.projects")} segments={projectSegments} />
      <Button variant="outline" size="sm" expanded={projectDetail} controls={projectDetail ? "approvals-projects-detail" : undefined} onclick={() => { projectDetail = !projectDetail; }}>{t("approvals.spend.detail")}</Button>
    </Stack>
  {/if}
{/snippet}

{#snippet subscriptionsControl()}
  <Switch
    checked={current?.subscriptions ?? false}
    label={t("approvals.execution.subscriptions")}
    disabled={current === null}
    onchange={(next) => void changeExecution({ subscriptions: next })}
  />
{/snippet}

{#snippet cell(row: ApprovalRow, key: string, compact: boolean)}
  {#if key === "action"}
    {#if row.kind === "rule"}
      {@const look = ruleDecisionLook(row.scoped.rule)}
      <Chip tone={look.tone}>{t(look.key)}</Chip>
    {:else}
      <Chip tone="err">{t("approvals.unreadable.chip")}</Chip>
    {/if}
  {:else if key === "motif"}
    <Stack direction="column" gap={1} scrollX>
      {#if row.kind === "rule"}
        {@const segments = ruleTargetSegments(row.scoped.rule)}
        <Text size="caption" tone="tx" mono truncate={!compact} wrap={compact ? "words" : "normal"}>{#each segments as segment, index (index)}{#if index > 0}<Break />{/if}{segment}{/each}</Text>
      {:else}
        <Text size="sm" tone="di" wrap={compact ? "words" : "normal"}>{failureLead(row.unreadable.failure, t)}</Text>
      {/if}
      {#if compact}
        <Text size="xs" tone="di" wrap="words">{scopeLabel(row)}</Text>
      {/if}
    </Stack>
  {:else if key === "scope"}
    <Text size="md" tone="mu">{scopeLabel(row)}</Text>
  {:else if key === "added"}
    {#if row.kind === "rule"}
      <Text size="md" tone="di">{originLabel(row.scoped)}</Text>
    {/if}
  {:else if row.kind === "rule"}
    <RuleRemoveMenu label={t("approvals.rules.remove")} onremove={() => removeRule(row.scoped)} />
  {/if}
{/snippet}

<Stack direction="column">
  <SettingsPageHead title={t("approvals.title")} description={t("approvals.intro")} descriptionWidth="560px" />
  {#if pageStale}
    <Notice lead={t("daemon.stale")} />
  {/if}

  <Stack direction="column">
    <Stack marginCss="var(--space-22) 0 var(--space-8)">
      <Text as="h2" size="md" weight={500} tone="mu">{t("approvals.section.approvals")}</Text>
    </Stack>
    <Card flush>
      {#if executionFailure !== null}
        <Stack paddingCss="var(--space-12) 0">
          <Notice
            lead={failureLead(executionFailure, t)}
            detail={failureDetail(executionFailure, t)}
          />
        </Stack>
      {/if}
      <DaemonSection resource={execution} loadingKey="approvals.loading" offlineKey="approvals.offline" paddingCss="var(--space-12) 0">
        {#snippet content()}
          <Stack marginCss="calc(var(--space-4) * -1) 0 0">
            <SettingRow title={t("approvals.execution.mode")} description={t("approvals.execution.modeHint")} control={modeControl} />
          </Stack>
          <SettingRow title={t("approvals.execution.wait")} description={t("approvals.execution.waitHint")} control={waitControl} divided />
          <SettingRow title={t("approvals.execution.subagents")} description={t("approvals.execution.subagentsHint")} control={subagentsControl} divided />
        {/snippet}
      </DaemonSection>
    </Card>

    <Stack direction="column" marginCss="var(--space-8) 0 0">
      <Card flush>
        {#snippet header()}
          <Stack grow><Text size="md" weight={500} tone="fg">{t("approvals.rules.title")}</Text></Stack>
          <Button variant="ghost" size="sm" width={127} pressed={adding} onclick={() => { adding = !adding; }}>{t("approvals.rules.add")}</Button>
        {/snippet}
        {#if adding}
          <Stack direction="column" gap={2} paddingCss="var(--space-12) 0">
            <Text weight={600}>{t("approvals.rules.terminal.title")}</Text>
            <Text size="xs" tone="di">{t("approvals.rules.terminal.hint")}</Text>
            <Preformatted text={approvalRuleCommand} />
          </Stack>
        {/if}
        {#if removal !== null}
          <Stack paddingCss="var(--space-12) 0">
            <Notice lead={failureLead(removal, t)} detail={failureDetail(removal, t)} />
          </Stack>
        {/if}
        <DaemonSection resource={rules} loadingKey="approvals.loading" offlineKey="approvals.offline" paddingCss="var(--space-12) 0">
          {#snippet content()}
            <Stack marginCss="calc(var(--space-4) * -1) calc(var(--space-14) * -1)">
              <DataTable
                label={t("approvals.rules.tableLabel")}
                {columns}
                {rows}
                rowKey={(row) => row.id}
                compactMaxWidth={640}
                {cell}
              />
            </Stack>
            {#if rows.length === 0}
              <Stack paddingCss="var(--space-12) 0"><Text size="xs" tone="di">{t("approvals.rules.none")}</Text></Stack>
            {/if}
          {/snippet}
        </DaemonSection>
      </Card>
    </Stack>
  </Stack>

  <Stack direction="column">
    <Stack direction="row" marginCss="var(--space-22) 0 var(--space-8)" align="center" gap={2}>
      <Stack grow><Text as="h2" size="md" weight={500} tone="mu">{t("approvals.section.budgets")}</Text></Stack>
      <Text size="sm" tone="di">{t("approvals.budgets.window")}</Text>
    </Stack>
    <Card flush>
      {#if current !== null}
        <SettingRow title={t("approvals.execution.sessionCost")} description={t("approvals.execution.sessionCostHint")} control={costControl} />
        <SettingRow title={t("approvals.execution.dayCost")} description={dayDescription} control={dayCostControl} divided />
      {/if}
      <DaemonSection resource={month} paddingCss="var(--space-12) var(--space-14)">
        {#snippet loading()}
          <SettingRow title={t("approvals.spend.projects")} description={t("approvals.loading")} divided={current !== null} />
        {/snippet}
        {#snippet offline()}
          <SettingRow title={t("approvals.spend.projects")} description={t("approvals.offline")} divided={current !== null} />
        {/snippet}
        {#snippet content()}
          <SettingRow title={t("approvals.spend.projects")} description={projectsDescription} control={projectsControl} divided={current !== null} />
          {#if projectDetail}
            <Stack id="approvals-projects-detail" direction="column" gap={2} paddingCss="0 var(--space-14) var(--space-12)">
              {#each monthShares as share (share.project)}
                <Stack direction="row" gap={3} align="center">
                  <Stack grow><Text size="sm" tone="tx">{projectLabel(share.project)}</Text></Stack>
                  <Text size="xs" tone="mu" numeric>{formatDollars(language, share.cost)}</Text>
                </Stack>
              {/each}
            </Stack>
          {/if}
        {/snippet}
      </DaemonSection>
      {#if current !== null}
        <SettingRow title={t("approvals.execution.subscriptions")} description={t("approvals.execution.subscriptionsHint")} control={subscriptionsControl} divided />
      {/if}
      <DaemonSection resource={spend} paddingCss="var(--space-12) var(--space-14)">
        {#snippet content(report)}
          {#each spendGaps(report) as gap (gap.key)}
            <Stack paddingCss="0 var(--space-14) var(--space-12)"><Text size="xs" tone="warn">{t(gap.key, gap.params)}</Text></Stack>
          {/each}
        {/snippet}
      </DaemonSection>
    </Card>
  </Stack>
</Stack>
