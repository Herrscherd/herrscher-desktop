<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { CircleAlert, CircleCheck, CircleDashed, CircleX, Icon, type IconGlyph, Stack, Text } from "../lib/ui";
import type { ChecksState } from "../model/pr";
import { axesText, blockingCount, type LocalCheckState, type PreReview } from "../model/preReview";

type Mark = "ok" | "err" | "warn" | "di";

interface Props {
  preReview: PreReview | null;
  checks: { state: ChecksState; mark: Mark } | null;
  openThreads: number;
}

let { preReview, checks, openThreads }: Props = $props();

const { t } = useLocale();

const glyphs = {
  ok: CircleCheck,
  err: CircleX,
  warn: CircleAlert,
  di: CircleDashed,
} as const satisfies Record<Mark, IconGlyph>;

const localMarks = {
  passed: "ok",
  failed: "err",
  running: "di",
} as const satisfies Record<LocalCheckState, Mark>;

const openThreadsText = $derived.by(() => {
  if (openThreads === 0) {
    return t("review.gate.none");
  }
  return openThreads === 1 ? t("review.gate.openOne") : t("review.gate.openCount", { count: openThreads });
});
</script>

{#snippet line(mark: Mark, words: string, detail?: Snippet)}
  <Stack direction="row" align="center" gap={2} minHeight="var(--space-24)">
    <Icon glyph={glyphs[mark]} size={13} tone={mark === "ok" ? "sage" : mark} />
    <Stack grow minWidthCss="0">
      <Text size="sm" tone="tx" truncate title={words}>{words}</Text>
    </Stack>
    {@render detail?.()}
  </Stack>
{/snippet}

<Stack direction="column" gap={0} grow minWidthCss="0" fid="review-gate">
  <Stack paddingCss="0 0 var(--space-6)">
    <Text size="xs" tone="di" weight={500}>{t("review.gate.label")}</Text>
  </Stack>
  {#if preReview !== null && preReview.axes.length > 0}
    {@render line(blockingCount(preReview.axes) === 0 ? "ok" : "err", axesText(preReview.axes, t))}
  {/if}
  {#if preReview !== null && preReview.check !== null}
    {@const { command, state } = preReview.check}
    {#snippet verdict()}
      <Text size="xs" tone="di">{t(`review.gate.check.${state}`)}</Text>
    {/snippet}
    {@render line(localMarks[state], command, verdict)}
  {/if}
  {#if checks !== null}
    {@const { state } = checks}
    {@render line(checks.mark, t("value.labelled", { label: t("git.checks"), value: t(`git.checksState.${state}`) }))}
  {/if}
  {@render line(openThreads === 0 ? "ok" : "warn", openThreadsText)}
</Stack>
