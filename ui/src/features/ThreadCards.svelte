<script lang="ts">
import { useLocale } from "../i18n/context";
import { Stack, ThreadCard } from "../lib/ui";
import { humanPaint } from "../model/channel";
import { indentPixels } from "../model/indent";
import { type ThreadRow, threadElapsedMs } from "../model/threads";
import { durationText } from "../model/time";
import { voiceLetter } from "./channelVoice";
import ThreadStateChip from "./ThreadStateChip.svelte";

interface Props {
  rows: ThreadRow[];
  daemonNow: number | null;
  onopen: (name: string) => void;
}

let { rows, daemonNow, onopen }: Props = $props();
const { t } = useLocale();

function messagesOf(row: ThreadRow): string {
  const count = row.session.usage?.messages ?? 0;
  if (count === 0) {
    return "";
  }
  return count === 1 ? t("subagents.messages.one", { count }) : t("subagents.messages.many", { count });
}

function elapsedOf(row: ThreadRow): string {
  const elapsed = threadElapsedMs(row, daemonNow);
  return elapsed === null ? "" : durationText(elapsed, t);
}
</script>

{#if rows.length > 0}
  <Stack direction="column" gapCss="var(--space-6)" marginCss="calc(var(--space-6) * -1) 0 0">
    {#each rows as row (row.session.name)}
      {@const paint = row.paint ?? humanPaint}
      {@const lastReply = row.session.usage?.lastReply ?? ""}
      <ThreadCard
        name={row.session.name}
        letter={voiceLetter({ speaker: "agent", name: row.session.name }, t)}
        color={paint.color}
        tint={paint.tint}
        offset={indentPixels(row.depth)}
        count={messagesOf(row)}
        preview={lastReply === "" ? row.session.task : lastReply}
        elapsed={elapsedOf(row)}
        elapsedTitle={t("subagents.elapsedTitle")}
        openText={t("subagents.open")}
        openLabel={t("subagents.openNamed", { name: row.session.name })}
        onopen={() => onopen(row.session.name)}
      >
        {#snippet state()}<ThreadStateChip state={row.state} />{/snippet}
      </ThreadCard>
    {/each}
  </Stack>
{/if}
