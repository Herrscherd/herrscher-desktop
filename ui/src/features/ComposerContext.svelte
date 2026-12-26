<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Icon, Progress, Spacer, Stack, Text } from "../lib/ui";
import { isLive, type ThreadRow } from "../model/threads";
import { shortThreadWords } from "./status";

interface Props {
  rows: ThreadRow[];
  contextRatio: number | null;
  asThreads?: boolean;
}

let { rows, contextRatio, asThreads = false }: Props = $props();

const { t } = useLocale();
const live = $derived(rows.filter((row) => isLive(row.state)));
const contextPercent = $derived(contextRatio === null ? 0 : Math.round(contextRatio * 100));
const contextLabel = $derived(t("composer.contextGauge", { percent: contextPercent }));
const countLabel = $derived.by(() => {
  const count = live.length;
  if (asThreads) {
    return count === 1 ? t("composer.thread", { count }) : t("composer.threads", { count });
  }
  return count === 1 ? t("subagents.one", { count }) : t("subagents.many", { count });
});
const summary = $derived(
  live
    .map((row) => {
      const state = t(shortThreadWords[row.state]);
      return asThreads ? `#${row.session.name} ${state}` : `${row.session.name}, ${state}`;
    })
    .join(" · "),
);
</script>

{#if live.length > 0 || contextRatio !== null}
  <Stack direction="row" align="center" gap={2} height="var(--space-30)" paddingCss="0 var(--space-4) var(--space-6)">
    {#if live.length > 0}
      <Stack direction="row" align="center" gapCss="var(--space-4)" minWidthCss="max-content">
        <Icon glyph={Bot} size={13} tone="agent-soft" />
        <Text size="sm" tone="agent-soft" wrap="nowrap">{countLabel}</Text>
      </Stack>
      <Text size="sm" tone="di" truncate grow>{summary}</Text>
    {:else}
      <Spacer />
    {/if}
    {#if contextRatio !== null}
      <Text size="sm" tone="di" numeric wrap="nowrap">{contextLabel}</Text>
      <Progress value={contextRatio} label={contextLabel} fill="info" decorative />
    {/if}
  </Stack>
{/if}
