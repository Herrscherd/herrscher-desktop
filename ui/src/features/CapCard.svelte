<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, CircleAlert, Gauge, Icon, LiveStatus, LogoTile, Progress, Spacer, Stack, SvgMark, Text } from "../lib/ui";
import { type CapKind, capActionsLocked, raisedCostCap } from "../model/cap";
import { formatDollars } from "../model/format";
import { clockOfDay } from "../model/time";
import { shortVendorNames } from "../model/vendors";
import { capTitle, stoppedSentence } from "./capWords";

interface Spend {
  cost: number;
  cap: number;
}

interface Props {
  kind: CapKind;
  spend: Spend | null;
  inWorktree: boolean;
  step: number;
  stoppedAt: number | null;
  spareEngine: string | null;
  spareEngineMark: string | null;
  switchedEngine: string | null;
  raising: boolean;
  switching: boolean;
  stopping: boolean;
  offline: boolean;
  onraise: () => void;
  onswitch: () => void;
  onstop: () => void;
}

let {
  kind,
  spend,
  inWorktree,
  step,
  stoppedAt,
  spareEngine,
  spareEngineMark,
  switchedEngine,
  raising,
  switching,
  stopping,
  offline,
  onraise,
  onswitch,
  onstop,
}: Props = $props();

const textInset = "calc(var(--space-44) + var(--space-11))";
const { language, t } = useLocale();
const engineName = shortVendorNames();
const amounts = $derived(
  spend === null ? null : { cost: formatDollars(spend.cost, { cents: true }), cap: formatDollars(spend.cap) },
);
const body = $derived(
  [
    amounts === null ? "" : t("cap.spent", amounts),
    stoppedSentence({ step, inWorktree }, t),
    amounts === null ? t("cap.mustBeRaised") : "",
  ]
    .filter((sentence) => sentence !== "")
    .join(" "),
);
const locked = $derived(capActionsLocked({ raising, switching, stopping, offline }));
const blocked = $derived(offline ? t("daemon.awaitingLink") : undefined);
const switchedText = $derived(
  switchedEngine === null ? "" : t("cap.switched", { engine: engineName(switchedEngine) }),
);
</script>

<Card tone="err" washed block label={t(capTitle[kind])}>
  <Stack direction="row" align="start" gap={3} paddingCss="var(--space-12) var(--space-14) var(--space-10)">
    <LogoTile well="err"><Icon glyph={Gauge} size={14} tone="ci-failed" /></LogoTile>
    <Stack grow basisCss="0" gapCss="var(--space-2)">
      <Text as="h3" fontSize="var(--fs-13)" weight={500} tone="fg">{t(capTitle[kind])}</Text>
      <Text size="sm" tone="mu">{body}</Text>
    </Stack>
    {#if stoppedAt !== null}
      <Text size="xs" tone="di" numeric wrap="nowrap">{clockOfDay(stoppedAt, language)}</Text>
    {/if}
  </Stack>
  {#if spend !== null && amounts !== null}
    <Stack gapCss="var(--space-6)" paddingCss={`0 var(--space-14) var(--space-10) ${textInset}`}>
      <Stack direction="row" gap={2}>
        <Text size="xs" tone="di">{t("cap.session")}</Text>
        <Spacer />
        <Text size="xs" tone="di" numeric>{t("panel.costOf", amounts)}</Text>
      </Stack>
      <Stack direction="row">
        <Progress value={spend.cost / spend.cap} label={t("panel.budget")} fill="ci-failed" grow decorative />
      </Stack>
    </Stack>
  {/if}
  <Stack direction="row" gap={2} align="center" wrap paddingCss={`var(--space-2) var(--space-14) var(--space-12) ${textInset}`}>
    {#if spend !== null}
      <Button variant="primary" size="sm" disabled={locked} {blocked} onclick={onraise}>{t("cap.raise", { cap: formatDollars(raisedCostCap(spend.cap)) })}</Button>
    {/if}
    {#if spareEngine !== null && switchedEngine === null}
      <Button variant="secondary" size="sm" disabled={locked} {blocked} onclick={onswitch}>
        {#if spareEngineMark !== null}<SvgMark svg={spareEngineMark} size={12} />{/if}
        {t("cap.resumeOn", { engine: engineName(spareEngine) })}
      </Button>
    {/if}
    <Button variant="ghost" size="sm" disabled={locked} {blocked} onclick={onstop}>{t("cap.stop")}</Button>
  </Stack>
  <Stack paddingCss={switchedText === "" ? undefined : `0 var(--space-14) var(--space-12) ${textInset}`}>
    <LiveStatus message={switchedText} glyph={CircleAlert} tone="err-soft" />
  </Stack>
</Card>
