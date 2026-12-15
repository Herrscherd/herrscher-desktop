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
  Segmented,
  Select,
  type SelectOption,
  SettingRow,
  Stack,
  Text,
  TextField,
} from "../lib/ui";
import {
  approvalRuleCommand,
  ruleDecisionLook,
  ruleRemovalArgv,
  ruleTargetSegments,
  type ScopedRule,
  type SpendReport,
  spendGaps,
} from "../model/approvals";
import { loadScopedApprovalRules, loadSpendLastDay, type ScopedApprovalRules, type UnreadableSession } from "../model/creation";
import {
  approvalModeChoices,
  type ExecutionDefaults,
  type ExecutionDefaultsChange,
  executionDefaultsWriteArgv,
  loadExecutionDefaults,
  sessionCostFromDraft,
  waitLabel,
  waitOptions,
} from "../model/executionDefaults";
import { formatDollars } from "../model/format";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import RuleRemoveMenu from "./RuleRemoveMenu.svelte";

type ApprovalRow =
  | { id: string; kind: "rule"; scoped: ScopedRule }
  | { id: string; kind: "unreadable"; unreadable: UnreadableSession };

const { language, t } = useLocale();
let rules = $state<Reading<ScopedApprovalRules> | null>(null);
let spend = $state<Reading<SpendReport> | null>(null);
let execution = $state<Reading<ExecutionDefaults> | null>(null);
let executionFailure = $state<Failure | null>(null);
let sessionCostDraft = $state("");
let removal = $state<Failure | null>(null);
let adding = $state(false);
const startRulesLoad = latestRequests();
const startSpendLoad = latestRequests();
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
  { key: "action", label: t("approvals.col.action"), width: "15%", compactWidth: "auto" },
  { key: "motif", label: t("approvals.col.motif"), width: "55%", compactWidth: "auto" },
  { key: "scope", label: t("approvals.col.scope"), width: "20%", compactWidth: "auto", hideWhenCompact: true },
  { key: "actions", label: t("approvals.rules.actions"), width: "10%", compactWidth: "72px" },
]);

onMount(() => {
  void loadRules();
  void loadSpend();
  void loadExecution();
});

async function loadExecution() {
  await applyLatest(startExecutionLoad, () => loadExecutionDefaults(language), (next) => {
    execution = next;
    if (next.ok) {
      sessionCostDraft = String(next.value.sessionCost);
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
  const cost = sessionCostFromDraft(sessionCostDraft, current.sessionCostMax);
  if (cost === null || cost === current.sessionCost) {
    sessionCostDraft = String(current.sessionCost);
    return;
  }
  void changeExecution({ sessionCost: cost });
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
  {:else if row.kind === "rule"}
    <RuleRemoveMenu label={t("approvals.rules.remove")} onremove={() => removeRule(row.scoped)} />
  {/if}
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600}>{t("approvals.title")}</Text>
    <Text size="md" tone="mu">{t("approvals.intro")}</Text>
  </Stack>

  <section class="section">
    <h2 class="section-title">{t("approvals.section.approvals")}</h2>
    <div class="card">
      {#if executionFailure !== null}
        <div class="notice-row">
          <Notice
            lead={t(`failure.${executionFailure.code}`)}
            detail={executionFailure.detail === "" ? t("daemon.noDetail") : executionFailure.detail}
          />
        </div>
      {/if}
      {#if execution === null}
        <div class="notice-row"><Text tone="di">{t("approvals.loading")}</Text></div>
      {:else if !execution.ok}
        <div class="notice-row">
          <Notice
            lead={t(`failure.${execution.failure.code}`)}
            detail={execution.failure.detail === "" ? t("daemon.noDetail") : execution.failure.detail}
          />
        </div>
      {:else}
        <SettingRow wrap title={t("approvals.execution.mode")} description={t("approvals.execution.modeHint")} control={modeControl} />
        <SettingRow wrap title={t("approvals.execution.wait")} description={t("approvals.execution.waitHint")} control={waitControl} divided />
      {/if}
    </div>

    <div class="rules">
      <Card flush>
        {#snippet header()}
          <Stack grow><Text size="md" weight={500} tone="fg">{t("approvals.rules.title")}</Text></Stack>
          <Button variant="ghost" size="sm" width={127} pressed={adding} onclick={() => { adding = !adding; }}>{t("approvals.rules.add")}</Button>
        {/snippet}
        {#if adding}
          <Stack direction="column" gap={2} paddingCss="12px 14px">
            <Text weight={600}>{t("approvals.rules.terminal.title")}</Text>
            <Text size="xs" tone="di">{t("approvals.rules.terminal.hint")}</Text>
            <Preformatted text={approvalRuleCommand} />
          </Stack>
        {/if}
        {#if removal !== null}
          <Stack paddingCss="12px 14px">
            <Notice lead={t(`failure.${removal.code}`)} detail={removal.detail === "" ? t("daemon.noDetail") : removal.detail} />
          </Stack>
        {/if}
        {#if rules === null}
          <Stack paddingCss="12px 14px"><Text tone="di">{t("approvals.loading")}</Text></Stack>
        {:else if !rules.ok}
          <Stack paddingCss="12px 14px">
            <Notice
              lead={t(`failure.${rules.failure.code}`)}
              detail={rules.failure.detail === "" ? t("daemon.noDetail") : rules.failure.detail}
            />
          </Stack>
        {:else}
          <Stack marginCss="-4px 0">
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
            <Stack paddingCss="12px 14px"><Text size="xs" tone="di">{t("approvals.rules.none")}</Text></Stack>
          {/if}
        {/if}
      </Card>
    </div>
  </section>

  <section class="section">
    <h2 class="section-title">{t("approvals.section.budgets")}</h2>
    <div class="card">
      {#if current !== null}
        <SettingRow wrap title={t("approvals.execution.sessionCost")} description={t("approvals.execution.sessionCostHint")} control={costControl} />
      {/if}
      <div class="spend" class:divided={current !== null}>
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
            {#each spendGaps(spend.value) as gap (gap.key)}
              <Text size="xs" tone="warn">{t(gap.key, gap.params)}</Text>
            {/each}
          </Stack>
        {/if}
      </div>
    </div>
  </section>
</Stack>

<style>
  .section {
    display: flex;
    flex-direction: column;
  }

  .section-title {
    margin: 22px 0 8px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--mu);
  }

  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 10px;
  }

  .rules {
    margin-top: 8px;
  }

  .notice-row {
    padding: 12px 14px;
  }

  .spend {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 14px;
  }

  .spend.divided {
    border-top: 1px solid var(--line);
  }
</style>
