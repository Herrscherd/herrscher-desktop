<script lang="ts">
import { onMount } from "svelte";
import { type Failure, runCommandFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Notice, Preformatted, Stack, Text } from "../lib/ui";
import {
  approvalRuleCommand,
  ruleDecisionLook,
  ruleRemovalArgv,
  ruleTarget,
  type ScopedRule,
  type SpendReport,
  spendGaps,
} from "../model/approvals";
import { loadScopedApprovalRules, loadSpendLastDay } from "../model/creation";
import { formatDollars } from "../model/format";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import RuleRemoveMenu from "./RuleRemoveMenu.svelte";

interface RuleRow extends ScopedRule {
  id: number;
}

const { language, t } = useLocale();
let rules = $state<Listing<ScopedRule> | null>(null);
let spend = $state<Reading<SpendReport> | null>(null);
let removal = $state<Failure | null>(null);
let adding = $state(false);
const startRulesLoad = latestRequests();
const startSpendLoad = latestRequests();

const ruleRows = $derived<RuleRow[]>(rules?.ok ? rules.items.map((row, id) => ({ id, ...row })) : []);
const columns = $derived<DataColumn[]>([
  { key: "action", label: t("approvals.col.action"), width: "15%", compactWidth: "112px" },
  { key: "motif", label: t("approvals.col.motif"), width: "59%", compactWidth: "auto" },
  { key: "scope", label: t("approvals.col.scope"), width: "20%", compactWidth: "auto" },
  { key: "actions", label: t("approvals.rules.actions"), width: "6%", compactWidth: "64px" },
]);

onMount(() => {
  void loadRules();
  void loadSpend();
});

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

async function removeRule(row: RuleRow) {
  removal = await runCommandFailure(ruleRemovalArgv(row), language);
  await loadRules();
}
</script>

{#snippet cell(row: RuleRow, key: string)}
  {#if key === "action"}
    {@const look = ruleDecisionLook(row.rule)}
    <Chip tone={look.tone}>{t(look.key)}</Chip>
  {:else if key === "motif"}
    <Text size="sm" tone="fg" mono truncate>{ruleTarget(row.rule)}</Text>
  {:else if key === "scope"}
    <Text size="xs" tone="di">{row.scope.kind === "all" ? t("approvals.scope.all") : row.scope.name}</Text>
  {:else}
    <RuleRemoveMenu label={t("approvals.rules.remove")} onremove={() => removeRule(row)} />
  {/if}
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="md" weight={600}>{t("approvals.title")}</Text>
    <Text size="sm" tone="di">{t("approvals.intro")}</Text>
  </Stack>

  <Stack direction="column" gap={2}>
    <Card flush>
      {#snippet header()}
        <Stack grow><Text weight={500} tone="fg">{t("approvals.rules.title")}</Text></Stack>
        <Button variant="ghost" size="sm" pressed={adding} onclick={() => { adding = !adding; }}>{t("approvals.rules.add")}</Button>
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
        <DataTable
          label={t("approvals.rules.tableLabel")}
          {columns}
          rows={ruleRows}
          rowKey={(row) => String(row.id)}
          compactMaxWidth={640}
          {cell}
        />
        {#if rules.items.length === 0}
          <Stack paddingCss="12px 14px"><Text size="xs" tone="di">{t("approvals.rules.none")}</Text></Stack>
        {/if}
      {/if}
    </Card>
    <Text size="xs" tone="di">{t("approvals.rules.intro")}</Text>
  </Stack>

  <Card flush>
    {#snippet header()}
      <Stack grow><Text weight={500} tone="fg">{t("approvals.spend.title")}</Text></Stack>
    {/snippet}
    <Stack paddingCss="12px 14px">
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
    </Stack>
  </Card>
</Stack>
