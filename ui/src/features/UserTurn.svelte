<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bubble, Code, Text } from "../lib/ui";
import { gatewayLabel } from "../model/agentProfile";
import { brandRegistry } from "../model/brandRegistry";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { messageParts } from "../model/mentions";
import { clockOfDay } from "../model/time";
import GatewayMark from "./GatewayMark.svelte";

interface Props {
  text: string;
  at?: number | null;
  origin?: string | null;
  checks?: GatewayCheck[];
}

let {
  text,
  at = null,
  origin = null,
  checks = [],
}: Props = $props();
const parts = $derived(messageParts(text));
const { language, t } = useLocale();
const brands = brandRegistry();
const sentFrom = $derived(
  origin === null || at === null
    ? ""
    : t("turn.sentFrom", {
        gateway: gatewayTitle(checks, origin, gatewayLabel(origin)),
        time: clockOfDay(at, language),
      }),
);
</script>

{#snippet source()}
  <GatewayMark svg={brands?.brandMark(origin ?? "") ?? null} size={11} />
  <Text size="xs" tone="di" numeric>{sentFrom}</Text>
{/snippet}

<Bubble footer={sentFrom === "" ? undefined : source}>
  <Text wrap="pre" tone="tx">{#each parts as part, index (index)}{#if part.kind === "mention"}<Text tone="info" weight={500}>{part.text}</Text>{:else if part.kind === "code"}<Code>{part.text}</Code>{:else if part.kind === "strong"}<Text as="strong" weight={600} tone="fg">{part.text}</Text>{:else}{part.text}{/if}{/each}</Text>
</Bubble>
