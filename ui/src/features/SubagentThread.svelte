<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Indent, Text } from "../lib/ui";
import { formatDollars } from "../model/format";
import type { SubagentEntry } from "../model/subagents";
import { clockReading } from "../model/time";
import SubagentLine from "./SubagentLine.svelte";

interface Props {
  entries: SubagentEntry[];
  onopen: (name: string) => void;
}

let { entries, onopen }: Props = $props();
const { language, t } = useLocale();
</script>

{#if entries.length > 0}
  <Card label={t("subagents.thread")}>
    {#each entries as entry (entry.name)}
      <Indent depth={entry.depth}>
        <SubagentLine name={entry.name} task={entry.task} status={entry.status}>
          {#snippet trailing()}
            {#if entry.elapsedMilliseconds !== null}
              {@const clock = clockReading(entry.elapsedMilliseconds)}
              <Text size="xs" tone="di" numeric>
                {t("subagents.startedAgo", { minutes: clock.minutes, seconds: clock.seconds })}
              </Text>
            {/if}
            <Text size="xs" tone="di" numeric>{formatDollars(language, entry.cost)}</Text>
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
      </Indent>
    {/each}
  </Card>
{/if}
