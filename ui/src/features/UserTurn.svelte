<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bubble, Chip, Stack, Text, TurnAvatar } from "../lib/ui";
import { gatewayLabel } from "../model/agentProfile";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { textParts } from "../model/mentions";
import { clockOfDay } from "../model/time";

interface Props {
  text: string;
  author?: string;
  at?: number | null;
  origin?: string | null;
  delegated?: boolean;
  checks?: GatewayCheck[];
  thread?: boolean;
  brand?: string | null;
}

let {
  text,
  author = "",
  at = null,
  origin = null,
  delegated = false,
  checks = [],
  thread = false,
  brand = null,
}: Props = $props();
const parts = $derived(textParts(text));
const { language, t } = useLocale();
const sentFrom = $derived(
  origin === null || at === null
    ? ""
    : t("turn.sentFrom", {
        gateway: gatewayTitle(checks, origin, gatewayLabel(origin)),
        time: clockOfDay(at, language),
      }),
);
</script>

{#snippet body()}{#each parts as part, index (index)}{#if part.mention}<Text tone="info" weight={500}>{part.text}</Text>{:else}{part.text}{/if}{/each}{/snippet}

{#snippet sender()}{#if sentFrom !== ""}<Text size="xs" tone="di">{sentFrom}</Text>{/if}{/snippet}

{#if thread}
  <Stack direction="row" gap={3} align="start" paddingCss="var(--space-8) 0 var(--space-2)">
    <TurnAvatar letter={author.charAt(0).toUpperCase()} mark={delegated ? brand : null} />
    <Stack gap={0} minWidthCss="0">
      <Stack direction="row" align="center" gap={2} height="var(--space-20)">
        <Text fontSize="var(--fs-13)" weight={600} tone={delegated ? "fg" : "tx"}>{author}</Text>
        {#if delegated}
          <Chip tone="agent" size="xs">{t("turn.principal")}</Chip>
        {/if}
      </Stack>
      <Text fontSize="var(--fs-13)" lineHeight="1.55" tone="tx" wrap="pre">{@render body()}</Text>
      {@render sender()}
    </Stack>
  </Stack>
{:else}
  <Bubble>
    <Text wrap="pre" tone="tx">{@render body()}</Text>
    {@render sender()}
  </Bubble>
{/if}
