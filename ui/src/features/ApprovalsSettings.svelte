<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, type DataColumn, DataTable, Notice, Preformatted, Stack, Text } from "../lib/ui";
import {
  type ApprovalRule,
  approvalRuleCommand,
  ruleDecisionLook,
  ruleTarget,
  type SpendReport,
  spendGaps,
} from "../model/approvals";
import { loadApprovalRules, loadSpendLastDay } from "../model/creation";
import { formatDollars } from "../model/format";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";

interface RuleRow {
  id: number;
  rule: ApprovalRule;
}

const { language, t } = useLocale();
let rules = $state<Listing<ApprovalRule> | null>(null);
let spend = $state<Reading<SpendReport> | null>(null);
let adding = $state(false);
const startRulesLoad = latestRequests();
const startSpendLoad = latestRequests();

const ruleRows = $derived<RuleRow[]>(rules?.ok ? rules.items.map((rule, id) => ({ id, rule })) : []);
const columns = $derived<DataColumn[]>([
  { key: "action", label: t("approvals.col.action"), width: "30%" },
  { key: "motif", label: t("approvals.col.motif"), width: "25%" },
  { key: "scope", label: t("approvals.col.scope"), width: "45%" },
]);

onMount(() => {
  void loadRules();
  void loadSpend();
});

async function loadRules() {
  await applyLatest(startRulesLoad, () => loadApprovalRules(language), (next) => {
    rules = next;
  });
}

async function loadSpend() {
  await applyLatest(startSpendLoad, () => loadSpendLastDay(language), (next) => {
    spend = next;
  });
}
</script>

{#snippet cell(row: RuleRow, key: string)}
  {#if key === "action"}
    {@const look = ruleDecisionLook(row.rule)}
    <Text size="sm" tone={look.tone} weight={500}>{t(look.key)}</Text>
  {:else if key === "motif"}
    <Text size="sm" tone="fg" mono truncate>{ruleTarget(row.rule)}</Text>
  {:else}
    <Text size="xs" tone="di">{t("approvals.scope.all")}</Text>
  {/if}
{/snippet}

<Stack direction="column" gap={6}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="md" weight={600}>{t("approvals.title")}</Text>
    <Text size="sm" tone="di">{t("approvals.intro")}</Text>
  </Stack>

  <Stack direction="column" gap={3}>
    <Stack direction="row" gap={3} align="start">
      <Stack direction="column" gap={1} grow>
        <Text as="h3" weight={600}>{t("approvals.rules.title")}</Text>
        <Text size="sm" tone="di">{t("approvals.rules.intro")}</Text>
      </Stack>
      <Button variant="primary" size="sm" pressed={adding} onclick={() => { adding = !adding; }}>{t("approvals.rules.add")}</Button>
    </Stack>
    {#if adding}
      <Card>
        <Stack direction="column" gap={2}>
          <Text weight={600}>{t("approvals.rules.terminal.title")}</Text>
          <Text size="xs" tone="di">{t("approvals.rules.terminal.hint")}</Text>
          <Preformatted text={approvalRuleCommand} />
        </Stack>
      </Card>
    {/if}
    {#if rules === null}
      <Text tone="di">{t("approvals.loading")}</Text>
    {:else if !rules.ok}
      <Notice
        lead={t(`failure.${rules.failure.code}`)}
        detail={rules.failure.detail === "" ? t("daemon.noDetail") : rules.failure.detail}
      />
    {:else}
      <DataTable
        label={t("approvals.rules.tableLabel")}
        {columns}
        rows={ruleRows}
        rowKey={(row) => String(row.id)}
        {cell}
      />
      {#if rules.items.length === 0}
        <Text size="xs" tone="di">{t("approvals.rules.none")}</Text>
      {/if}
    {/if}
  </Stack>

  <Stack direction="column" gap={2}>
    <Text as="h3" weight={600}>{t("approvals.spend.title")}</Text>
    {#if spend === null}
      <Text tone="di">{t("approvals.loading")}</Text>
    {:else if !spend.ok}
      <Notice
        lead={t(`failure.${spend.failure.code}`)}
        detail={spend.failure.detail === "" ? t("daemon.noDetail") : spend.failure.detail}
      />
    {:else}
      <Text size="sm" tone="tx" numeric>{t("approvals.spend.lastDay", { amount: formatDollars(language, spend.value.cost) })}</Text>
      {#each spendGaps(spend.value) as gap (gap.key)}
        <Text size="xs" tone="warn">{t(gap.key, gap.params)}</Text>
      {/each}
    {/if}
  </Stack>
</Stack>
