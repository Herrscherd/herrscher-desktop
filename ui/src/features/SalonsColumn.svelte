<script lang="ts">
import { useLocale } from "../i18n/context";
import { ChannelNav, Chip, ConversationGlyph, Hash, LabelGroup, ThreadLink } from "../lib/ui";
import type { PreviousAgent } from "../model/sessions";
import { isLive, type ThreadRow } from "../model/threads";
import { elapsedSince, elapsedText } from "../model/time";
import ThreadMark from "./ThreadMark.svelte";

interface Props {
  rows: ThreadRow[];
  previous: PreviousAgent[];
  now: number;
  onconversation: () => void;
  onthread: (name: string) => void;
}

let { rows, previous, now, onconversation, onthread }: Props = $props();

const { t } = useLocale();
const open = $derived(rows.filter((row) => row.state !== "archived"));
const archived = $derived(rows.filter((row) => row.state === "archived"));
const live = $derived(rows.filter((row) => isLive(row.state)).length);

function endedText(agent: PreviousAgent): string {
  return agent.endedAt === null ? "" : elapsedText(elapsedSince(agent.endedAt, now), t);
}
</script>

<ChannelNav label={t("subagents.salons")}>
  <LabelGroup label={t("subagents.salons")} look="nav">
    <ThreadLink label={t("salon.nav.conversation")} glyph={ConversationGlyph} onclick={onconversation} />
    <ThreadLink label={t("salon.nav.backstage")} active color="var(--lbl)" glyph={Hash}>
      {#snippet trailing()}
        {#if live > 0}
          <Chip size="xs" height="var(--size-16)" title={t("lineage.running", { count: live })} spoken={t("lineage.running", { count: live })}>{live}</Chip>
        {/if}
      {/snippet}
    </ThreadLink>
  </LabelGroup>
  {#if open.length > 0}
    <LabelGroup label={t("subagents.threads")} look="nav">
      {#each open as row (row.session.name)}
        <ThreadLink label={row.session.name} color={row.paint?.color} onclick={() => onthread(row.session.name)}>
          {#snippet trailing()}<ThreadMark state={row.state} />{/snippet}
        </ThreadLink>
      {/each}
    </LabelGroup>
  {/if}
  {#if archived.length > 0 || previous.length > 0}
    <LabelGroup label={t("subagents.archived")} look="nav">
      {#each archived as row (row.session.name)}
        <ThreadLink label={row.session.name} color="var(--rail-add)" onclick={() => onthread(row.session.name)} />
      {/each}
      {#each previous as agent (`${agent.name}:${agent.endedAt}`)}
        <ThreadLink label={agent.name} color="var(--rail-add)">
          {#snippet trailing()}{endedText(agent)}{/snippet}
        </ThreadLink>
      {/each}
    </LabelGroup>
  {/if}
</ChannelNav>
