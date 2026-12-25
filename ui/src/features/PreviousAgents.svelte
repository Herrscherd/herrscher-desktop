<script lang="ts">
import { useLocale } from "../i18n/context";
import { SectionToggle, Spacer, Stack, Text, UsersGlyph } from "../lib/ui";
import { formatDollars } from "../model/format";
import { previousAgentsCount, type Session } from "../model/sessions";
import { durationText, elapsedSince, elapsedText } from "../model/time";
import { previousStatusLabel } from "./status";

interface Props {
  fid?: string | undefined;
  session: Session;
  now: number;
}

let { fid = undefined, session, now }: Props = $props();
const { language, t } = useLocale();
const count = $derived(previousAgentsCount(session));
let open = $state(false);
</script>

{#if session.previousAgents.length > 0}
  <SectionToggle
    {fid}
    variant="row"
    title={t("subagents.previousTitle")}
    count={count.capped ? t("subagents.previousCapped", { count: count.total }) : String(count.total)}
    bind:open
  >
    {#snippet icon()}
      <UsersGlyph size={14} strokeWidth={1.75} aria-hidden="true" />
    {/snippet}
    {#each session.previousAgents as previous, index (index)}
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
          <Text size="xs" tone="di" numeric>{formatDollars(language, previous.cost)}</Text>
        </Stack>
      </Stack>
    {/each}
  </SectionToggle>
{/if}
