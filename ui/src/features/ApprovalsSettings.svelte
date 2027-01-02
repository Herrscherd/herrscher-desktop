<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  ActionMenu,
  Break,
  Button,
  Card,
  Chip,
  DashedNote,
  type DataColumn,
  DataTable,
  Eye,
  type IconGlyph,
  Notice,
  Pencil,
  Plus,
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
  Zap,
} from "../lib/ui";
import {
  approvalRuleCommand,
  projectShares,
  ruleDecisionLook,
  ruleOriginKey,
  ruleRemovalCall,
  ruleTarget,
  ruleTargetSegments,
  type ScopedRule,
  spendGaps,
} from "../model/approvals";
import { CapField } from "../model/capField.svelte";
import {
  loadScopedApprovalRules,
  loadSpendLastDay,
  loadSpendMonth,
  type UnreadableSession,
} from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { formatDuration } from "../model/duration";
import {
  type DefaultModeChoice,
  defaultModeChoices,
  durationSeconds,
  type ExecutionDefaultsChange,
  executionDefaultsWriteCall,
  loadExecutionDefaults,
  type QuickMode,
  waitOptions,
} from "../model/executionDefaults";
import { failureDetail, failureLead } from "../model/failure";
import { dollarSign, formatDollars } from "../model/format";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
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
const executionWrite = new SettingsWrite(() => execution.reload());
let removal = $state<Failure | null>(null);
let adding = $state(false);
let projectDetail = $state(false);

const current = $derived(execution.value);
const pageStale = $derived(execution.stale || rules.stale || month.stale || spend.stale);
const sessionCap = new CapField(
  () => (current === null ? null : { amount: current.sessionCost, max: current.sessionCostMax }),
  (sessionCost) => changeExecution({ sessionCost }),
);
const dayCap = new CapField(
  () => (current === null ? null : { amount: current.dayCost, max: current.dayCostMax }),
  (dayCost) => changeExecution({ dayCost }),
);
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
const quickModeIcons: Record<QuickMode, IconGlyph> = { plan: Eye, "accept-edits": Pencil, auto: Zap };
const modeOptions = $derived(defaultModeChoices(current?.mode ?? "").map(modeOption));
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
  { key: "actions", label: "", width: "6%", compactWidth: "auto" },
]);

function changeExecution(change: ExecutionDefaultsChange): Promise<boolean> {
  return executionWrite.run("execution", () => callFailure(executionDefaultsWriteCall(change), language));
}

function modeOption(choice: DefaultModeChoice) {
  if (choice.kind === "quick") {
    return {
      value: choice.mode as string,
      label: t(`approvals.execution.mode.${choice.mode}`),
      glyph: quickModeIcons[choice.mode],
    };
  }
  return {
    value: choice.mode,
    label: choice.known === null ? choice.mode : t(`newSession.approval.${choice.known}`),
  };
}

function capProblem(field: CapField, max: number): string | undefined {
  return field.refused ? t("approvals.execution.costInvalid", { max: formatDollars(max) }) : undefined;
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
    spent: formatDollars(spent),
    cap: formatDollars(cap),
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
    width="140px"
    label={t("approvals.execution.wait")}
    groups={[{ label: null, options: waitChoices }]}
    bind:value={() => current?.wait ?? "", (next) => void changeExecution({ wait: next })}
  />
{/snippet}

{#snippet subagentsControl()}
  <Switch
    bind:checked={() => current?.subagents ?? false, (next) => void changeExecution({ subagents: next })}
    label={t("approvals.execution.subagents")}
    disabled={current === null}
  />
{/snippet}

{#snippet costControl()}
  <TextField
    bind:value={sessionCap.text}
    width="90px"
    prefix={dollarSign}
    inset="var(--space-9)"
    inputmode="decimal"
    label={t("approvals.execution.sessionCost")}
    placeholder={t("approvals.execution.noCap")}
    invalid={sessionCap.refused}
    describedby={sessionCap.refused ? "approvals-session-cost-problem" : undefined}
    onblur={() => void sessionCap.commit()}
  />
{/snippet}

{#snippet dayCostControl()}
  <Stack direction="row" align="center" gap={2}>
    {#if daySpent !== null && current !== null && current.dayCost > 0}
      <Progress decorative width={120} fill="mu" value={daySpent / current.dayCost} label={dayProgressText(daySpent, current.dayCost)} />
    {/if}
    <TextField
      bind:value={dayCap.text}
      width="90px"
      prefix={dollarSign}
      inset="var(--space-9)"
      inputmode="decimal"
      label={t("approvals.execution.dayCost")}
      placeholder={t("approvals.execution.noCap")}
      invalid={dayCap.refused}
      describedby={dayCap.refused ? "approvals-day-cost-problem" : undefined}
      onblur={() => void dayCap.commit()}
    />
  </Stack>
{/snippet}

{#snippet projectsControl()}
  {#if monthShares.length > 0}
    <Stack direction="row" align="center" gap={2}>
      <StackedBar fid="approvals-projects" label={t("approvals.spend.projects")} segments={projectSegments} />
      <Button variant="outline" size="sm" expanded={projectDetail} controls={projectDetail ? "approvals-projects-detail" : undefined} onclick={() => { projectDetail = !projectDetail; }}>{t("approvals.spend.detail")}</Button>
    </Stack>
  {/if}
{/snippet}

{#snippet subscriptionsControl()}
  <Switch
    bind:checked={() => current?.subscriptions ?? false, (next) => void changeExecution({ subscriptions: next })}
    label={t("approvals.execution.subscriptions")}
    disabled={current === null}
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
        {#if compact}
          <Text size="caption" tone="tx" mono wrap="words">{#each ruleTargetSegments(row.scoped.rule) as segment, index (index)}{#if index > 0}<Break />{/if}{segment}{/each}</Text>
        {:else}
          <Text size="caption" tone="tx" mono truncate>{ruleTarget(row.scoped.rule)}</Text>
        {/if}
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
    <Stack direction="row" justify="end">
      <ActionMenu
        fixed
        label={t("approvals.rules.actions")}
        size="sm"
        glyphSize={14}
        actions={[{ label: t("approvals.rules.remove"), onselect: () => removeRule(row.scoped) }]}
      />
    </Stack>
  {/if}
{/snippet}

<SettingsPage title={t("approvals.title")} description={t("approvals.intro")}>
  {#if pageStale}
    <Notice lead={t("daemon.stale")} />
  {/if}

  <SettingsSection title={t("approvals.section.approvals")}>
    <Card bare>
      {#if executionWrite.failure !== null}
        <Stack paddingCss="var(--space-12) var(--space-14)">
          <Notice
            lead={failureLead(executionWrite.failure, t)}
            detail={failureDetail(executionWrite.failure, t)}
          />
        </Stack>
      {/if}
      <DaemonSection resource={execution} loadingKey="approvals.loading" offlineKey="approvals.offline" paddingCss="var(--space-12) var(--space-14)">
        {#snippet content()}
          <SettingRow title={t("approvals.execution.mode")} description={t("approvals.execution.modeHint")} control={modeControl} wrap />
          <SettingRow title={t("approvals.execution.wait")} description={t("approvals.execution.waitHint")} control={waitControl} divided />
          <SettingRow title={t("approvals.execution.subagents")} description={t("approvals.execution.subagentsHint")} control={subagentsControl} divided />
        {/snippet}
      </DaemonSection>
    </Card>

    <Card bare>
      {#snippet header()}
        <Stack grow><Text size="md" weight={500} tone="fg">{t("approvals.rules.title")}</Text></Stack>
        <Button variant="ghost" size="sm" icon={Plus} iconSize={12} pressed={adding} onclick={() => { adding = !adding; }}>{t("approvals.rules.add")}</Button>
      {/snippet}
      {#if adding}
        <Stack direction="column" gap={2} paddingCss="var(--space-12) var(--space-14)">
          <Text weight={600}>{t("approvals.rules.terminal.title")}</Text>
          <Text size="xs" tone="di">{t("approvals.rules.terminal.hint")}</Text>
          <Preformatted text={approvalRuleCommand} />
        </Stack>
      {/if}
      {#if removal !== null}
        <Stack paddingCss="var(--space-12) var(--space-14)">
          <Notice lead={failureLead(removal, t)} detail={failureDetail(removal, t)} />
        </Stack>
      {/if}
      <DaemonSection resource={rules} loadingKey="approvals.loading" offlineKey="approvals.offline" paddingCss="var(--space-12) var(--space-14)">
        {#snippet content()}
          {#if rows.length === 0}
            <Stack paddingCss="var(--space-12) var(--space-14)"><DashedNote>{t("approvals.rules.none")}</DashedNote></Stack>
          {:else}
            <DataTable
              label={t("approvals.rules.tableLabel")}
              {columns}
              {rows}
              rowKey={(row) => row.id}
              compactMaxWidth={640}
              {cell}
            />
          {/if}
        {/snippet}
      </DaemonSection>
    </Card>
  </SettingsSection>

  <SettingsSection title={t("approvals.section.budgets")}>
    {#snippet actions()}
      <Text size="sm" tone="di">{t("approvals.budgets.window")}</Text>
    {/snippet}
    <Card bare>
      {#if current !== null}
        <SettingRow title={t("approvals.execution.sessionCost")} description={t("approvals.execution.sessionCostHint")} problem={capProblem(sessionCap, current.sessionCostMax)} problemId="approvals-session-cost-problem" control={costControl} />
        <SettingRow title={t("approvals.execution.dayCost")} description={dayDescription} figure={daySpent === null ? undefined : formatDollars(daySpent)} problem={capProblem(dayCap, current.dayCostMax)} problemId="approvals-day-cost-problem" control={dayCostControl} divided />
      {/if}
      <DaemonSection resource={month} paddingCss="var(--space-12) var(--space-14)">
        {#snippet loading()}
          <SettingRow title={t("approvals.spend.projects")} description={t("approvals.loading")} divided={current !== null} />
        {/snippet}
        {#snippet offline()}
          <SettingRow title={t("approvals.spend.projects")} description={t("approvals.offline")} divided={current !== null} />
        {/snippet}
        {#snippet content()}
          <SettingRow title={t("approvals.spend.projects")} description={projectsDescription} control={projectsControl} divided={current !== null} wrap />
          {#if projectDetail}
            <Stack id="approvals-projects-detail" direction="column" gap={2} paddingCss="0 var(--space-14) var(--space-12)">
              {#each monthShares as share (share.project)}
                <Stack direction="row" gap={3} align="center">
                  <Stack grow><Text size="sm" tone="tx">{projectLabel(share.project)}</Text></Stack>
                  <Text size="xs" tone="mu" numeric>{formatDollars(share.cost)}</Text>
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
  </SettingsSection>
</SettingsPage>
