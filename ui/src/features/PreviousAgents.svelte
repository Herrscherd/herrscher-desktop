<script lang="ts">
import { useLocale } from "../i18n/context";
import { SectionToggle, Spacer, Stack, Text, UsersGlyph } from "../lib/ui";
import { formatDollars } from "../model/format";
import { keyedPreviousAgents, previousAgentsCount, type Session } from "../model/sessions";
import { durationText, elapsedSince, elapsedText } from "../model/time";
import { previousStatusLabel } from "./status";

interface Props {
  fid?: string | undefined;
  session: Session;
  owner?: string | undefined;
  now: number;
}

let { fid = undefined, session, owner = undefined, now }: Props = $props();
const { t } = useLocale();
const count = $derived(previousAgentsCount(session));
const countText = $derived(
  count.capped ? t("subagents.previousCapped", { count: count.total }) : String(count.total),
);
let openedFor = $state<string | null>(null);
</script>

{#if session.previousAgents.length > 0}
  <SectionToggle
    {fid}
    variant="row"
    title={t("subagents.previousTitle")}
    label={owner === undefined ? undefined : t("subagents.previousOf", { name: owner, count: countText })}
    count={countText}
    bind:open={() => openedFor === session.name, (open) => (openedFor = open ? session.name : null)}
  >
    {#snippet icon()}
      <UsersGlyph size={14} strokeWidth={1.75} aria-hidden="true" />
    {/snippet}
    {#each keyedPreviousAgents(session.previousAgents) as { key, agent: previous } (key)}
      <Stack direction="column" gap={0} paddingX={2}>
        <Stack direction="row" align="center" gap={2}>
          <Text size="md" truncate title={previous.name} fid="previous-agent">{previous.name}</Text>
          <Spacer />
          <Text size="xs" tone="di">{t(previousStatusLabel[previous.status])}</Text>
        </Stack>
        <Stack direction="row" align="center" gap={2}>
          {#if previous.endedAt !== null}
            <Text size="xs" tone="di" numeric>{elapsedText(elapsedSince(previous.endedAt, now), t)}</Text>
          {/if}
          <Spacer />
          {#if previous.durationMilliseconds > 0}
            <Text size="xs" tone="di" numeric>{durationText(previous.durationMilliseconds, t)}</Text>
          {/if}
          <Text size="xs" tone="di" numeric>{formatDollars(previous.cost)}</Text>
        </Stack>
      </Stack>
    {/each}
  </SectionToggle>
{/if}
