<script lang="ts">
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import { ArrowDown, ArrowUp, Bars, Card, Chip, Hx, Icon, markColour, Pin, Spacer, Stack, Text } from "../lib/ui";
import { brandRegistry } from "../model/brandRegistry";
import { formatDollars } from "../model/format";
import type { AccountLimits } from "../model/providers";
import {
  barHeight,
  type DailySpend,
  hoursSince,
  isSpendless,
  lastBuckets,
  peakBucket,
  type SpendLine,
  spendLines,
  spendTrendPercent,
} from "../model/spend";
import type { VendorNames } from "../model/vendors";
import BrandMark from "./BrandMark.svelte";

interface Props {
  vendorName: VendorNames;
  spend: DailySpend;
  limits: readonly AccountLimits[];
  now: number;
}

const shownBuckets = 12;
const shownLines = 4;

let { vendorName, spend, limits, now }: Props = $props();

const { language, t } = useLocale();
const registry = brandRegistry();
const buckets = $derived(lastBuckets(spend.buckets, shownBuckets));
const peak = $derived(peakBucket(buckets));
const lines = $derived(spendLines(spend.accounts, shownLines));
const trend = $derived(spendTrendPercent(spend));

function peakColour(vendor: string | null): string | undefined {
  const mark = vendor === null ? null : (registry?.brandMark(vendor) ?? null);
  return mark === null ? undefined : (markColour(mark) ?? undefined);
}

function lineText(line: SpendLine): string {
  const names = joinedNames(line.vendors.map(vendorName), language);
  if (line.vendors.length > 1) {
    return names;
  }
  const [only] = line.accounts;
  if (line.accounts.length > 1 || only === undefined) {
    return `${names}, ${t("fleet.spend.accounts.many", { count: line.accounts.length })}`;
  }
  const plan = limits.find((row) => row.vendor === only.vendor && row.account === only.account)?.plan ?? "";
  return [names, plan || only.account].filter((part) => part !== "").join(", ");
}
</script>

<Card bare clip>
  {#snippet header()}
    <Hx>{t("fleet.spend.widget")}</Hx>
    <Text as="h3" size="md" weight={500} tone="fg">{t("fleet.spend.title")}</Text>
    <Spacer />
    <Icon glyph={Pin} size={13} tone="di" />
  {/snippet}
  <Stack direction="column" paddingCss="var(--space-12)">
    <Stack direction="row" gap={2} align="center">
      <Text fontSize="var(--fs-20)" weight={600} tone="fg" numeric title={t("fleet.spend.window")}>{formatDollars(language, spend.cost)}</Text>
      <Text size="sm" tone="di" truncate>{t("fleet.spend.allVendors")}</Text>
      <Spacer />
      {#if trend !== null}
        <Chip icon={trend < 0 ? ArrowDown : ArrowUp} iconSize={11} title={t(trend < 0 ? "fleet.spend.trendDown" : "fleet.spend.trendUp")}>{t("fleet.spend.trend", { percent: Math.abs(trend) })}</Chip>
      {/if}
    </Stack>
    {#each spend.gaps as gap (gap.key)}
      <Text size="xs" tone="warn">{t(gap.key, gap.params)}</Text>
    {/each}
    {#if isSpendless(spend)}
      <Text size="xs" tone="di">{t("fleet.spend.empty")}</Text>
    {/if}
    {#if buckets.length > 0}
      <Stack marginCss="var(--space-16) 0 0">
        <Bars
          label={t("fleet.spend.title")}
          height="var(--size-72)"
          bars={buckets.map((bucket) => ({
            height: barHeight(bucket.cost, buckets),
            title: formatDollars(language, bucket.cost),
            colour: bucket === peak ? peakColour(bucket.vendor) : undefined,
          }))}
        />
      </Stack>
      <Stack direction="row" gap={2} align="center" marginCss="var(--space-6) 0 0">
        <Text size="xs" tone="di" numeric>{t("fleet.spend.hoursAgo", { count: hoursSince(buckets, now) })}</Text>
        <Spacer />
        <Text size="xs" tone="di">{t("fleet.spend.axisNow")}</Text>
      </Stack>
    {/if}
    <Stack direction="column" gapCss="var(--space-6)" marginCss="var(--space-12) 0 0">
      {#each lines as line (line.vendors[0])}
        <Stack direction="row" gap={2} align="center">
          <BrandMark name={line.vendors[0] ?? ""} size="logo" />
          <Text size="sm" tone="mu" truncate title={lineText(line)}>{lineText(line)}</Text>
          <Spacer />
          <Text size="sm" tone="tx" numeric>{formatDollars(language, line.cost)}</Text>
        </Stack>
      {/each}
    </Stack>
  </Stack>
</Card>
