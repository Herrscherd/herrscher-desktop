<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, CirclePause, Icon, Stack, Text } from "../lib/ui";
import { raisedCostCap } from "../model/cap";
import { formatDollars } from "../model/format";

interface Props {
  cost: number;
  cap: number;
  stoppedSubagents: number;
  onraise: () => void;
}

let { cost, cap, stoppedSubagents, onraise }: Props = $props();

const { language, t } = useLocale();
const raisedLabel = $derived(formatDollars(language, raisedCostCap(cap)));
</script>

<Card tone="warn">
  {#snippet header()}
    <Icon glyph={CirclePause} size={14} tone="warn" />
    {t("cap.title")}
  {/snippet}
  <Text size="md" tone="mu">
    {t("cap.body", { cost: formatDollars(language, cost), cap: formatDollars(language, cap) })}
  </Text>
  {#if stoppedSubagents > 0}
    <Text size="xs" tone="agent">
      {stoppedSubagents === 1
        ? t("cap.stoppedOne", { count: stoppedSubagents })
        : t("cap.stoppedMany", { count: stoppedSubagents })}
    </Text>
  {/if}
  <Stack direction="row" gap={2}>
    <Button variant="primary" size="sm" onclick={onraise}>{t("cap.raise", { cap: raisedLabel })}</Button>
  </Stack>
</Card>
