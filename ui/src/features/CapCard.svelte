<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, CirclePause, Icon, Progress, Stack, Text } from "../lib/ui";
import type { CapKind } from "../model/cap";
import { capActionsLocked, raisedCostCap } from "../model/cap";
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
  offline: boolean;
  onraise: () => void;
  onstop: () => void;
}

let { kind, spend, hasDraft, raising, stopping, offline, onraise, onstop }: Props = $props();

const { t } = useLocale();
const body = $derived(
  kind === "cost" ? t("cap.body") : kind === "tokens" ? t("cap.bodyTokens") : t("cap.bodyCohort"),
);
const raisedLabel = $derived(spend === null ? "" : formatDollars(raisedCostCap(spend.cap)));
const raiseLabel = $derived(hasDraft ? t("cap.raise", { cap: raisedLabel }) : t("cap.raiseOnly", { cap: raisedLabel }));
const locked = $derived(capActionsLocked({ raising, stopping, offline }));
const blocked = $derived(offline ? t("daemon.awaitingLink") : undefined);
</script>

<Card tone="warn">
  {#snippet header()}
    <Icon glyph={CirclePause} size={14} tone="warn" />
    {t("cap.title")}
  {/snippet}
  <Text size="md" tone="mu">{body}</Text>
  {#if spend !== null}
    {@const spendLabel = t("composer.spend", {
      cost: formatDollars(spend.cost),
      cap: formatDollars(spend.cap),
    })}
    <Stack direction="row" gap={2} align="center">
      <Text size="xs" tone="mu" numeric>{spendLabel}</Text>
      <Progress value={spend.cap > 0 ? spend.cost / spend.cap : 0} label={spendLabel} width={240} decorative />
    </Stack>
  {/if}
  <Stack direction="row" gap={2}>
    {#if spend !== null}
      <Button variant="primary" size="sm" disabled={locked} {blocked} onclick={onraise}>{raiseLabel}</Button>
    {/if}
    <Button variant="ghost" size="sm" disabled={locked} {blocked} onclick={onstop}>{t("cap.stop")}</Button>
  </Stack>
</Card>
