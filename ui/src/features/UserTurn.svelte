<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bubble, Chip, Stack, Text, TurnAvatar } from "../lib/ui";
import { textParts } from "../model/mentions";

interface Props {
  text: string;
  author?: string;
  thread?: boolean;
  brand?: string | null;
}

let { text, author = "", thread = false, brand = null }: Props = $props();
const parts = $derived(textParts(text));
const principal = $derived(author === "Claude");
const { t } = useLocale();
</script>

{#snippet body()}
  {#each parts as part, index (index)}{#if part.mention}<Text tone="info" weight={500}>{part.text}</Text>{:else}{part.text}{/if}{/each}
{/snippet}

{#if thread}
  <Stack direction="row" gap={3} align="start" paddingCss="8px 0 2px">
    <TurnAvatar letter={author.charAt(0).toUpperCase()} mark={principal ? brand : null} />
    <Stack gap={0} minWidthCss="0">
      <Stack direction="row" align="center" gap={2} height={20}>
        <Text fontSize="13px" weight={600} tone={principal ? "fg" : "tx"}>{author}</Text>
        {#if principal}
          <Chip tone="agent" size="xs">{t("turn.principal")}</Chip>
        {/if}
      </Stack>
      <Text fontSize="13px" lineHeight="1.55" tone="tx" wrap="pre">{@render body()}</Text>
    </Stack>
  </Stack>
{:else}
  <Bubble>
    <Text wrap="pre" tone="tx">{@render body()}</Text>
  </Bubble>
{/if}
