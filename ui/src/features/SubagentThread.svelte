<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Indent, Text } from "../lib/ui";
import { formatDollars } from "../model/format";
import type { SubagentEntry } from "../model/subagents";
import { durationText } from "../model/time";
import SubagentLine from "./SubagentLine.svelte";

interface Props {
  entries: SubagentEntry[];
  onopen: (name: string) => void;
  onall?: () => void;
}

let { entries, onopen, onall }: Props = $props();
const { language, t } = useLocale();
</script>

{#if entries.length > 0}
  <Card label={t("subagents.thread")}>
    {#each entries as entry (entry.name)}
      <Indent depth={entry.depth}>
        <SubagentLine name={entry.name} task={entry.task} status={entry.status}>
          {#snippet trailing()}
            {#if entry.messages > 0}
              <Text size="xs" tone="di" numeric>
                {entry.messages === 1 ? t("subagents.messages.one", { count: 1 }) : t("subagents.messages.many", { count: entry.messages })}
              </Text>
            {/if}
            {#if entry.toolCalls > 0}
              <Text size="xs" tone="di" numeric>
                {entry.toolCalls === 1 ? t("subagents.calls.one", { count: 1 }) : t("subagents.calls.many", { count: entry.toolCalls })}
              </Text>
            {/if}
            {#if entry.elapsedMilliseconds !== null}
              <Text size="xs" tone="di" numeric>{durationText(entry.elapsedMilliseconds, t)}</Text>
            {:else if entry.lastTurnMilliseconds > 0}
              <Text size="xs" tone="di" numeric>{durationText(entry.lastTurnMilliseconds, t)}</Text>
            {/if}
            {#if entry.cost !== null}
              <Text size="xs" tone="di" numeric>{formatDollars(language, entry.cost)}</Text>
            {/if}
            <Button
              variant="ghost"
              size="sm"
              label={t("subagents.openNamed", { name: entry.name })}
              onclick={() => onopen(entry.name)}
            >
              {t("subagents.open")}
            </Button>
          {/snippet}
        </SubagentLine>
        {#if entry.lastReply !== ""}
          <Text size="xs" tone="di" truncate>{entry.lastReply}</Text>
        {/if}
      </Indent>
    {/each}
    {#if onall !== undefined}
      <Button variant="ghost" size="sm" onclick={onall}>{t("subagents.all")}</Button>
    {/if}
  </Card>
{/if}
