<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bubble, Text } from "../lib/ui";
import { gatewayLabel } from "../model/agentProfile";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { textParts } from "../model/mentions";
import { clockOfDay } from "../model/time";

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

<Bubble>
  <Text wrap="pre" tone="tx">{#each parts as part, index (index)}{#if part.mention}<Text tone="info" weight={500}>{part.text}</Text>{:else}{part.text}{/if}{/each}</Text>
  {#if sentFrom !== ""}<Text size="xs" tone="di">{sentFrom}</Text>{/if}
</Bubble>
