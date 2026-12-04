<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bubble, Chip, CircleAlert, CircleCheck, CircleX, LoaderCircle, Stack, Step, Text } from "../lib/ui";
import type { Entry } from "../model/events";
import { formatCost } from "../model/format";

interface Props {
  entry: Entry;
}

let { entry }: Props = $props();

const { language, t } = useLocale();
</script>

{#if entry.kind === "user"}
  <Bubble>
    <Text wrap="pre" tone="fg">{entry.text}</Text>
    {#snippet footer()}
      <Text size="xs" tone="di">{entry.author === "" ? t("conversation.you") : entry.author}</Text>
    {/snippet}
  </Bubble>
{:else if entry.kind === "tool"}
  {#if entry.state === "started"}
    <Step glyph={LoaderCircle} spin>{entry.label}</Step>
  {:else if entry.state === "succeeded"}
    <Step glyph={CircleCheck} tone="ok">{entry.label}</Step>
  {:else}
    <Step glyph={CircleX} tone="err">
      {entry.label}
      {#snippet aside()}{entry.error}{/snippet}
    </Step>
  {/if}
{:else}
  <Stack gap={2}>
    <Text wrap="pre" tone="tx">{entry.text}</Text>
    {#if entry.done}
      <Stack direction="row" gap={2} align="center">
        {#if entry.outcome !== "completed"}
          <Chip tone={entry.outcome === "failed" ? "err" : "warn"} icon={CircleAlert}>{t(`outcome.${entry.outcome}`)}</Chip>
        {/if}
        {#if entry.cost > 0}
          <Text size="xs" tone="di" numeric>{formatCost(language, entry.cost)}</Text>
        {/if}
      </Stack>
    {/if}
  </Stack>
{/if}
