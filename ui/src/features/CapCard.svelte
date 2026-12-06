<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, CirclePause, Icon, Progress, Stack, Text } from "../lib/ui";
import type { CapKind } from "../model/cap";
import { raisedCostCap } from "../model/cap";
import { formatDollars } from "../model/format";

interface Spend {
  cost: number;
  cap: number;
}

interface Props {
  kind: CapKind;
  spend: Spend | null;
  hasDraft: boolean;
  raising: boolean;
  stopping: boolean;
  onraise: () => void;
  onstop: () => void;
}

let { kind, spend, hasDraft, raising, stopping, onraise, onstop }: Props = $props();

const { language, t } = useLocale();
const body = $derived(
  kind === "cost" ? t("cap.body") : kind === "tokens" ? t("cap.bodyTokens") : t("cap.bodyCohort"),
);
const raisedLabel = $derived(spend === null ? "" : formatDollars(language, raisedCostCap(spend.cap)));
const raiseLabel = $derived(hasDraft ? t("cap.raise", { cap: raisedLabel }) : t("cap.raiseOnly", { cap: raisedLabel }));
const busy = $derived(raising || stopping);
</script>

<Card tone="warn">
  {#snippet header()}
    <Icon glyph={CirclePause} size={14} tone="warn" />
    {t("cap.title")}
  {/snippet}
  {#if spend !== null}
    <Text size="md" tone="mu">
      {t("cap.body", { cost: formatDollars(language, spend.cost), cap: formatDollars(language, spend.cap) })}
    </Text>
    {@const spendLabel = t("composer.spend", {
      cost: formatDollars(language, spend.cost),
      cap: formatDollars(language, spend.cap),
    })}
    <Stack direction="row" gap={2} align="center">
      <Text size="xs" tone="mu" numeric>{spendLabel}</Text>
      <Progress value={spend.cap > 0 ? spend.cost / spend.cap : 0} label={spendLabel} width={240} />
    </Stack>
  {:else}
    <Text size="md" tone="mu">{body}</Text>
  {/if}
  <Stack direction="row" gap={2}>
    {#if spend !== null}
      <Button variant="primary" size="sm" disabled={busy} onclick={onraise}>{raiseLabel}</Button>
    {/if}
    <Button variant="ghost" size="sm" disabled={busy} onclick={onstop}>{t("cap.stop")}</Button>
  </Stack>
</Card>
