<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { Bot, Icon, Progress, Spacer, Stack, Text } from "../lib/ui";
import { isLive, type ThreadRow } from "../model/threads";
import { shortThreadWords } from "./status";

interface Props {
  rows: ThreadRow[];
  contextRatio: number | null;
  unknownSince?: string | null;
  asThreads?: boolean;
  tools?: Snippet | undefined;
}

let { rows, contextRatio, unknownSince = null, asThreads = false, tools = undefined }: Props = $props();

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

{#if live.length > 0 || contextRatio !== null || tools !== undefined}
  <Stack direction="row" align="center" gap={2} narrowWrap={tools !== undefined} minHeight="var(--space-30)" paddingCss="0 var(--space-4) var(--space-6)">
    {#if live.length > 0}
      <Stack direction="row" align="center" gapCss="var(--space-4)" minWidthCss="max-content">
        <Icon glyph={Bot} size={13} tone="agent-soft" />
        <Text size="sm" tone="agent-soft" wrap="nowrap">{countLabel}</Text>
      </Stack>
      <Text size="sm" tone="di" truncate grow>{unknownSince === null ? summary : t("composer.stateUnknown", { time: unknownSince })}</Text>
    {:else}
      <Spacer />
    {/if}
    {@render tools?.()}
    {#if contextRatio !== null}
      <Text size="sm" tone="di" numeric wrap="nowrap">{contextLabel}</Text>
      <Progress value={contextRatio} label={contextLabel} fill="info" decorative />
    {/if}
  </Stack>
{/if}
