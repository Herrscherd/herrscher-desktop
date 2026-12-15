<script lang="ts">
import { onMount } from "svelte";
import { type Failure, runCommandFailure } from "../daemon";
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
  Switch,
  Text,
  TextField,
} from "../lib/ui";
import {
  approvalRuleCommand,
  type MonthSpend,
  projectShares,
  ruleDecisionLook,
  ruleOriginKey,
  ruleRemovalArgv,
  ruleTargetSegments,
  type ScopedRule,
  type SpendReport,
  spendGaps,
} from "../model/approvals";
import {
  loadScopedApprovalRules,
  loadSpendLastDay,
  loadSpendMonth,
  type ScopedApprovalRules,
  type UnreadableSession,
} from "../model/creation";
import {
  approvalModeChoices,
  costFromDraft,
  type ExecutionDefaults,
  type ExecutionDefaultsChange,
  executionDefaultsWriteArgv,
  loadExecutionDefaults,
  waitLabel,
  waitOptions,
} from "../model/executionDefaults";
import { formatDateTime, formatDollars } from "../model/format";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import RuleRemoveMenu from "./RuleRemoveMenu.svelte";
import SettingsPageHead from "./SettingsPageHead.svelte";

type ApprovalRow =
  | { id: string; kind: "rule"; scoped: ScopedRule }
  | { id: string; kind: "unreadable"; unreadable: UnreadableSession };

const { language, t } = useLocale();
let rules = $state<Reading<ScopedApprovalRules> | null>(null);
let spend = $state<Reading<SpendReport> | null>(null);
let month = $state<Reading<MonthSpend> | null>(null);
let execution = $state<Reading<ExecutionDefaults> | null>(null);
let executionFailure = $state<Failure | null>(null);
let sessionCostDraft = $state("");
let dayCostDraft = $state("");
let removal = $state<Failure | null>(null);
let adding = $state(false);
const startRulesLoad = latestRequests();
const startSpendLoad = latestRequests();
const startMonthLoad = latestRequests();
const startExecutionLoad = latestRequests();

const current = $derived(execution?.ok ? execution.value : null);
const modeOptions = $derived(
  approvalModeChoices.map((mode) => ({ value: mode, label: t(`newSession.approval.${mode}`) })),
);
const waitChoices = $derived<SelectOption[]>(
  current === null ? [] : waitOptions(current).map((wait) => ({ value: wait, label: waitLabel(wait) })),
);

const rows = $derived<ApprovalRow[]>(
  rules?.ok
    ? [
        ...rules.value.rules.map((scoped, index) => ({ id: `rule-${index}`, kind: "rule" as const, scoped })),
        ...rules.value.unreadable.map((unreadable, index) => ({
          id: `unreadable-${index}`,
          kind: "unreadable" as const,
          unreadable,
        })),
      ]
    : [],
);
const columns = $derived<DataColumn[]>([
  { key: "action", label: t("approvals.col.action"), width: "13%", compactWidth: "auto" },
  { key: "motif", label: t("approvals.col.motif"), width: "40%", compactWidth: "auto" },
  { key: "scope", label: t("approvals.col.scope"), width: "17%", compactWidth: "auto", hideWhenCompact: true },
  { key: "added", label: t("approvals.col.added"), width: "20%", compactWidth: "auto", hideWhenCompact: true },
  { key: "actions", label: t("approvals.rules.actions"), width: "10%", compactWidth: "auto" },
]);

onMount(() => {
  void loadRules();
  void loadSpend();
  void loadMonth();
  void loadExecution();
});

async function loadExecution() {
  await applyLatest(startExecutionLoad, () => loadExecutionDefaults(language), (next) => {
    execution = next;
    if (next.ok) {
      sessionCostDraft = String(next.value.sessionCost);
      dayCostDraft = String(next.value.dayCost);
    }
  });
}

async function changeExecution(change: ExecutionDefaultsChange) {
  executionFailure = await runCommandFailure(executionDefaultsWriteArgv(change), language);
  await loadExecution();
}

function commitSessionCost() {
  if (current === null) {
    return;
  }
  const cost = costFromDraft(sessionCostDraft, current.sessionCostMax);
  if (cost === null || cost === current.sessionCost) {
    sessionCostDraft = String(current.sessionCost);
    return;
  }
  void changeExecution({ sessionCost: cost });
}

function commitDayCost() {
  if (current === null) {
    return;
  }
  const cost = costFromDraft(dayCostDraft, current.dayCostMax);
  if (cost === null || cost === current.dayCost) {
    dayCostDraft = String(current.dayCost);
    return;
  }
  void changeExecution({ dayCost: cost });
}

async function loadRules() {
  await applyLatest(startRulesLoad, () => loadScopedApprovalRules(language), (next) => {
    rules = next;
  });
}

async function loadSpend() {
  await applyLatest(startSpendLoad, () => loadSpendLastDay(language), (next) => {
    spend = next;
  });
}

async function loadMonth() {
  await applyLatest(startMonthLoad, () => loadSpendMonth(language), (next) => {
    month = next;
  });
}

async function removeRule(scoped: ScopedRule) {
  removal = await runCommandFailure(ruleRemovalArgv(scoped), language);
  await loadRules();
}

function scopeLabel(row: ApprovalRow): string {
  if (row.kind === "unreadable") {
    return row.unreadable.session;
  }
  return row.scoped.scope.kind === "all" ? t("approvals.scope.all") : row.scoped.scope.name;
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
    bind:value={sessionCostDraft}
    width="90px"
    inputmode="decimal"
    label={t("approvals.execution.sessionCost")}
    placeholder={t("approvals.execution.noCap")}
    onblur={commitSessionCost}
  />
{/snippet}

{#snippet dayCostControl()}
  <TextField
    bind:value={dayCostDraft}
    width="90px"
    inputmode="decimal"
    label={t("approvals.execution.dayCost")}
    placeholder={t("approvals.execution.noCap")}
    onblur={commitDayCost}
  />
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
        <Text size="sm" tone="di" wrap={compact ? "words" : "normal"}>{t(`failure.${row.unreadable.failure.code}`)}</Text>
      {/if}
      {#if compact}
        <Text size="xs" tone="di" wrap="words">{scopeLabel(row)}</Text>
      {/if}
    </Stack>
  {:else if key === "scope"}
    <Text size="md" tone="mu">{scopeLabel(row)}</Text>
  {:else if key === "added"}
    {#if row.kind === "rule"}
      <Stack direction="column" gap={0}>
        <Text size="sm" tone="tx">{originLabel(row.scoped)}</Text>
        {#if row.scoped.date !== ""}
          <Text size="xs" tone="di" numeric>{formatDateTime(language, row.scoped.date)}</Text>
        {/if}
      </Stack>
    {/if}
  {:else if row.kind === "rule"}
    <RuleRemoveMenu label={t("approvals.rules.remove")} onremove={() => removeRule(row.scoped)} />
  {/if}
{/snippet}

<Stack direction="column">
  <SettingsPageHead title={t("approvals.title")} description={t("approvals.intro")} descriptionWidth="560px" />

  <Stack direction="column">
    <Stack marginCss="22px 0 8px">
      <Text as="h2" size="md" weight={500} tone="mu">{t("approvals.section.approvals")}</Text>
    </Stack>
    <Card flush>
      {#if executionFailure !== null}
        <Stack paddingCss="12px 0">
          <Notice
            lead={t(`failure.${executionFailure.code}`)}
            detail={executionFailure.detail === "" ? t("daemon.noDetail") : executionFailure.detail}
          />
        </Stack>
      {/if}
      {#if execution === null}
        <Stack paddingCss="12px 0"><Text tone="di">{t("approvals.loading")}</Text></Stack>
      {:else if !execution.ok}
        <Stack paddingCss="12px 0">
          <Notice
            lead={t(`failure.${execution.failure.code}`)}
            detail={execution.failure.detail === "" ? t("daemon.noDetail") : execution.failure.detail}
          />
        </Stack>
      {:else}
        <Stack marginCss="-4px 0 0">
          <SettingRow wrap title={t("approvals.execution.mode")} description={t("approvals.execution.modeHint")} control={modeControl} />
        </Stack>
        <SettingRow wrap title={t("approvals.execution.wait")} description={t("approvals.execution.waitHint")} control={waitControl} divided />
        <SettingRow wrap title={t("approvals.execution.subagents")} description={t("approvals.execution.subagentsHint")} control={subagentsControl} divided />
      {/if}
    </Card>

    <Stack direction="column" marginCss="8px 0 0">
      <Card flush>
        {#snippet header()}
          <Stack grow><Text size="md" weight={500} tone="fg">{t("approvals.rules.title")}</Text></Stack>
          <Button variant="ghost" size="sm" width={127} pressed={adding} onclick={() => { adding = !adding; }}>{t("approvals.rules.add")}</Button>
        {/snippet}
        {#if adding}
          <Stack direction="column" gap={2} paddingCss="12px 0">
            <Text weight={600}>{t("approvals.rules.terminal.title")}</Text>
            <Text size="xs" tone="di">{t("approvals.rules.terminal.hint")}</Text>
            <Preformatted text={approvalRuleCommand} />
          </Stack>
        {/if}
        {#if removal !== null}
          <Stack paddingCss="12px 0">
            <Notice lead={t(`failure.${removal.code}`)} detail={removal.detail === "" ? t("daemon.noDetail") : removal.detail} />
          </Stack>
        {/if}
        {#if rules === null}
          <Stack paddingCss="12px 0"><Text tone="di">{t("approvals.loading")}</Text></Stack>
        {:else if !rules.ok}
          <Stack paddingCss="12px 0">
            <Notice
              lead={t(`failure.${rules.failure.code}`)}
              detail={rules.failure.detail === "" ? t("daemon.noDetail") : rules.failure.detail}
            />
          </Stack>
        {:else}
          <Stack marginCss="-4px -14px">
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
            <Stack paddingCss="12px 0"><Text size="xs" tone="di">{t("approvals.rules.none")}</Text></Stack>
          {/if}
        {/if}
      </Card>
    </Stack>
  </Stack>

  <Stack direction="column">
    <Stack marginCss="22px 0 8px">
      <Text as="h2" size="md" weight={500} tone="mu">{t("approvals.section.budgets")}</Text>
    </Stack>
    <Card flush>
      {#if current !== null}
        <SettingRow wrap title={t("approvals.execution.sessionCost")} description={t("approvals.execution.sessionCostHint")} control={costControl} />
        <SettingRow wrap title={t("approvals.execution.dayCost")} description={t("approvals.execution.dayCostHint")} control={dayCostControl} divided />
      {/if}
      <Stack direction="column" gap={2} paddingCss="10px 0" divided={current !== null}>
        <Text size="md" weight={500} tone="fg">{t("approvals.spend.title")}</Text>
        {#if spend === null}
          <Text tone="di">{t("approvals.loading")}</Text>
        {:else if !spend.ok}
          <Notice
            lead={t(`failure.${spend.failure.code}`)}
            detail={spend.failure.detail === "" ? t("daemon.noDetail") : spend.failure.detail}
          />
        {:else}
          <Stack direction="column" gap={1}>
            <Text size="sm" tone="tx" numeric>{t("approvals.spend.lastDay", { amount: formatDollars(language, spend.value.cost) })}</Text>
            {#if current !== null && current.dayCost > 0}
              <Progress decorative grow value={spend.value.cost / current.dayCost} label={dayProgressText(spend.value.cost, current.dayCost)} />
              <Text size="xs" tone="mu" numeric>{dayProgressText(spend.value.cost, current.dayCost)}</Text>
            {/if}
            {#each spendGaps(spend.value) as gap (gap.key)}
              <Text size="xs" tone="warn">{t(gap.key, gap.params)}</Text>
            {/each}
          </Stack>
        {/if}
      </Stack>
      {#if current !== null}
        <SettingRow wrap title={t("approvals.execution.subscriptions")} description={t("approvals.execution.subscriptionsHint")} control={subscriptionsControl} divided />
      {/if}
      <Stack direction="column" gap={2} paddingCss="10px 0" divided>
        <Text size="md" weight={500} tone="fg">{t("approvals.spend.projects")}</Text>
        {#if month === null}
          <Text tone="di">{t("approvals.loading")}</Text>
        {:else if !month.ok}
          <Notice
            lead={t(`failure.${month.failure.code}`)}
            detail={month.failure.detail === "" ? t("daemon.noDetail") : month.failure.detail}
          />
        {:else}
          {#each projectShares(month.value) as share (share.project)}
            <Stack direction="row" gap={3} align="center">
              <Text size="sm" tone="tx">{projectLabel(share.project)}</Text>
              <Progress decorative grow value={share.percent / 100} label={projectLabel(share.project)} />
              <Text size="xs" tone="mu" numeric>{t("approvals.spend.share", { percent: share.percent })}</Text>
            </Stack>
          {:else}
            <Text size="xs" tone="di">{t("approvals.spend.noProjects")}</Text>
          {/each}
        {/if}
      </Stack>
    </Card>
  </Stack>
</Stack>
