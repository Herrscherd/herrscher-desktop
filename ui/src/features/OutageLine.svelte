<script lang="ts">
import { useLocale } from "../i18n/context";
import { namedParts } from "../i18n/namedParts";
import { Icon, Stack, Superscript, Text, Timer } from "../lib/ui";
import type { ProviderOutage } from "../model/eventFrame";
import { clockOfDay } from "../model/time";
import NamedSentence from "./NamedSentence.svelte";
import { lostTimeText, ordinalSuffix } from "./outageWords";

interface Props {
  outage: ProviderOutage;
}

let { outage }: Props = $props();

const { language, t } = useLocale();
const lostTime = $derived(lostTimeText(outage.lostMs, t));
const sentence = $derived(
  namedParts([ordinalSuffix(outage.attempt, language, t)], language, (ordinal) =>
    t("outage.resumed", {
      provider: outage.provider,
      code: String(outage.code),
      time: clockOfDay(outage.at, language),
      attempt: outage.attempt,
      ordinal,
    }),
  ),
);
</script>

<Stack direction="row" align="center" gap={2} minHeight="var(--size-26)" paddingCss="0 var(--space-2)">
  <Icon glyph={Timer} size={13} tone="di" />
  <Text size="sm" tone="di" truncate narrow="wrap" grow>
    <NamedSentence parts={sentence}>
      {#snippet named(suffix)}<Superscript>{suffix}</Superscript>{/snippet}
    </NamedSentence>
  </Text>
  {#if lostTime !== null}
    <Text size="xs" tone="di" numeric wrap="nowrap">{lostTime}</Text>
  {/if}
</Stack>
