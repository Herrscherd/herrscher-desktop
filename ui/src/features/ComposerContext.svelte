<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Icon, Progress, Spacer, Stack, Text } from "../lib/ui";
import { spendOf } from "../model/cap";
import { formatDollars } from "../model/format";
import { type Session, tokenBudgetRatio } from "../model/sessions";
import { statusIconTone, statusLook } from "./status";

interface Props {
  session: Session;
  subagents: Session[];
  contextRatio: number | null;
}

let { session, subagents, contextRatio }: Props = $props();

const { language, t } = useLocale();
const budgetRatio = $derived(session.usage ? tokenBudgetRatio(session.usage) : null);
const budgetPercent = $derived(budgetRatio === null ? 0 : Math.round(budgetRatio * 100));
const budgetLabel = $derived(t("composer.tokenGauge", { percent: budgetPercent }));
const spend = $derived(spendOf(session));
const contextPercent = $derived(contextRatio === null ? 0 : Math.round(contextRatio * 100));
const contextLabel = $derived(t("composer.contextGauge", { percent: contextPercent }));
</script>

<Stack gutter>
{#if subagents.length > 0 || budgetRatio !== null || spend !== null || contextRatio !== null}
  <Stack direction="row" align="center" gap={2}>
    {#if subagents.length > 0}
      <Icon glyph={Bot} size={12} tone="agent" />
      <Text size="xs" tone="mu">
        {subagents.length === 1 ? t("subagents.one", { count: 1 }) : t("subagents.many", { count: subagents.length })}
      </Text>
      {#each subagents as subagent (subagent.name)}
        <Icon glyph={statusLook[subagent.status].glyph} size={12} tone={statusIconTone(subagent.status)} />
        <Text size="xs" tone="di" truncate>{subagent.task === "" ? subagent.name : subagent.task}</Text>
      {/each}
    {/if}
    <Spacer />
    {#if spend}
      <Text size="xs" tone="di" numeric>
        {t("composer.spend", { cost: formatDollars(language, spend.cost), cap: formatDollars(language, spend.cap) })}
      </Text>
    {/if}
    {#if contextRatio !== null}
      <Text size="xs" tone="di" numeric>{contextLabel}</Text>
      <Progress value={contextRatio} label={contextLabel} fill="mu" decorative />
    {/if}
    {#if budgetRatio !== null}
      <Text size="xs" tone="di" numeric>{budgetLabel}</Text>
      <Progress value={budgetRatio} label={budgetLabel} fill="info" decorative />
    {/if}
  </Stack>
{/if}
</Stack>
