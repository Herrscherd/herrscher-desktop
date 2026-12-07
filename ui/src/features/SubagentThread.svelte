<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Icon, Indent, Spacer, Stack, Text } from "../lib/ui";
import { formatDollars } from "../model/format";
import type { SubagentEntry } from "../model/subagents";
import { clockReading } from "../model/time";
import { statusIconTone, statusLook } from "./status";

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
        <Stack direction="row" align="center" gap={2}>
          <Icon glyph={statusLook[entry.status].glyph} size={12} tone={statusIconTone(entry.status)} />
          <Text size="md" truncate>{entry.task === "" ? entry.name : entry.task}</Text>
          <Spacer />
          <Text size="xs" tone="di">{t(statusLook[entry.status].label)}</Text>
          {#if entry.elapsedMilliseconds !== null}
            {@const clock = clockReading(entry.elapsedMilliseconds)}
            <Text size="xs" tone="di" numeric>
              {t("subagents.runningFor", { minutes: clock.minutes, seconds: clock.seconds })}
            </Text>
          {/if}
          <Text size="xs" tone="di" numeric>{formatDollars(language, entry.cost)}</Text>
          <Button variant="ghost" size="sm" onclick={() => onopen(entry.name)}>{t("subagents.open")}</Button>
        </Stack>
      </Indent>
    {/each}
  </Card>
{/if}
