<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Chip,
  CircleAlert,
  CircleCheck,
  GitMerge,
  Icon,
  Lock,
  Monogram,
  SectionLabel,
  SidePanel,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { type AgentReview, type AxisReading, reviewAxes, standingOf } from "../model/agentReview";
import { type AgentOption, agentInitial } from "../model/agents";
import type { SessionBadge } from "../model/groups";
import {
  mergeStepOf,
  ownReviewOf,
  type PullRequest,
  type PullRequestApproval,
  type ReviewedHead,
} from "../model/pr";
import { ageText, type Reviewer, reviewersOf } from "../model/reviewers";
import type { ReviewThread } from "../model/reviewThreads";
import { type Session, titleOf } from "../model/sessions";
import { vendorNames } from "../model/vendors";
import AgentLogo from "./AgentLogo.svelte";

interface Props {
  threads: ReviewThread[];
  pullRequest: PullRequest | null;
  approval: PullRequestApproval | null;
  head: ReviewedHead | null;
  agents: AgentOption[];
  session: Session | null;
  sessionState: SessionBadge["kind"] | null;
  personName: string;
  now: number;
  busy: boolean;
  overlay: boolean;
  onmerge: (headSha: string) => void;
}

let {
  threads,
  pullRequest,
  approval,
  head,
  agents,
  session,
  sessionState,
  personName,
  now,
  busy,
  overlay,
  onmerge,
}: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();
let confirmedHead = $state<string | null>(null);
const review = $derived(pullRequest?.review ?? null);
const reviewers = $derived(reviewersOf(threads));
const silentReview = $derived(
  review === null || reviewers.some((reviewer) => reviewer.author === review.agent) ? null : review,
);
const open = $derived(pullRequest?.state === "open");
const axes = $derived(review?.axes ?? []);
const standing = $derived(review === null ? null : standingOf(review, pullRequest?.headSha ?? ""));
const own = $derived(open && pullRequest !== null && approval?.known ? ownReviewOf(pullRequest, approval) : null);
const mergeStep = $derived(
  pullRequest === null || head === null ? null : mergeStepOf(pullRequest, approval, head, confirmedHead),
);

function remarksText(count: number): string {
  return count === 1 ? t("review.reviewer.one") : t("review.reviewer.many", { count });
}

function sentence(...parts: string[]): string {
  return parts.filter((part) => part !== "").join(", ");
}

function reviewText({ at, state }: AgentReview): string {
  return sentence(t(`review.agentReview.${standing ?? state}`), ageText(now, at, t));
}

function reviewerText(reviewer: Reviewer): string {
  const outdated = standing === "stale" && reviewer.author === review?.agent;
  return sentence(
    outdated ? t("review.agentReview.stale") : "",
    remarksText(reviewer.remarks),
    ageText(now, reviewer.latest, t),
  );
}

function shortName(agent: string): string {
  const backend = agents.find((option) => option.name === agent)?.backend;
  return backend === undefined ? agent : vendorName(backend);
}

function axesTitle(agent: string): string {
  return axes.length === reviewAxes.length
    ? t("review.axes.all", { agent: shortName(agent) })
    : t("review.axes.some", { agent: shortName(agent), count: axes.length });
}

function axisNote({ axis, remarks }: AxisReading): string {
  if (remarks > 0) {
    return remarksText(remarks);
  }
  if (axis === "ci" || axis === "comments" || axis === "docs") {
    return t(`review.axisClear.${axis}`);
  }
  return "";
}

function merge(headSha: string) {
  confirmedHead = null;
  onmerge(headSha);
}
</script>

{#snippet person(mark: Snippet, name: string, chip: Snippet, detail: string)}
  <Stack direction="row" gap={2} align="center" height="var(--size-34)">
    {@render mark()}
    <Stack grow minWidthCss="0">
      <Stack direction="row" gap={2} align="center">
        <Text size="md" tone="fg" weight={500} lineHeight="1.25" truncate>{name}</Text>
        {@render chip()}
      </Stack>
      {#if detail !== ""}
        <Text size="xs" tone="di" lineHeight="1.25" truncate title={detail}>{detail}</Text>
      {/if}
    </Stack>
  </Stack>
{/snippet}

{#snippet agentRow(agent: string, detail: string)}
  {#snippet mark()}
    <AgentLogo {agent} {agents} size={18} />
  {/snippet}
  {#snippet chip()}
    <Chip size="xs" tone="agent">{t("review.role.agent")}</Chip>
  {/snippet}
  {@render person(mark, agent, chip, detail)}
{/snippet}

<SidePanel label={t("review.reviewers.label")} {overlay} fid="review-panel">
  <Stack gapCss="var(--space-16)">
    <Stack>
      <Stack paddingCss="0 0 var(--space-6)">
        <SectionLabel>{t("review.reviewers.label")}</SectionLabel>
      </Stack>
      {#if !open && reviewers.length === 0 && silentReview === null}
        <Text size="sm" tone="di">{t("review.reviewers.none")}</Text>
      {/if}
      {#if silentReview !== null}
        {@render agentRow(silentReview.agent, reviewText(silentReview))}
      {/if}
      {#each reviewers as reviewer (reviewer.author)}
        {@const detail = reviewerText(reviewer)}
        {#if reviewer.byAgent}
          {@render agentRow(reviewer.author, detail)}
        {:else}
          {#snippet mark()}
            <Monogram letter={agentInitial(reviewer.author)} size="xs" tone="avatar" />
          {/snippet}
          {#snippet chip()}{/snippet}
          {@render person(mark, reviewer.author, chip, detail)}
        {/if}
      {/each}
      {#if own !== null}
        {#snippet mark()}
          <Monogram letter={agentInitial(personName === "" ? t("salon.you") : personName)} size="xs" tone="account" fill="var(--account-tint-1)" />
        {/snippet}
        {#snippet chip()}
          {#if own.standing === "approved"}
            <Chip size="xs" tone="ok">{t("review.role.approved")}</Chip>
          {:else if own.standing === "awaited"}
            <Chip size="xs" tone="warn">{t("review.role.awaited")}</Chip>
          {/if}
        {/snippet}
        {@render person(mark, t("salon.you"), chip, own.effect === null ? "" : t(`review.you.${own.effect}`))}
      {/if}
      {#if open && session !== null}
        {#snippet mark()}
          <AgentLogo agent={session.agent} {agents} size={18} />
        {/snippet}
        {#snippet chip()}
          <Chip size="xs">{t("review.role.author")}</Chip>
        {/snippet}
        {@render person(mark, titleOf(session), chip, t(`review.author.${sessionState ?? "unknown"}`))}
      {/if}
    </Stack>
    {#if review !== null && axes.length > 0}
      <Stack>
        <Stack direction="row" align="center" paddingCss="0 0 var(--space-6)">
          <SectionLabel>{axesTitle(review.agent)}</SectionLabel>
          <Spacer />
          <Text size="xs" tone="di">{sentence(standing === "stale" ? t("review.axes.stale") : "", ageText(now, review.at, t))}</Text>
        </Stack>
        {#each axes as reading (reading.axis)}
          <Stack direction="row" gap={2} align="center" height="var(--space-24)">
            <Icon glyph={reading.remarks > 0 ? CircleAlert : CircleCheck} size={13} tone={reading.remarks > 0 ? "warn" : "sage"} />
            <Text size="sm" tone="tx">{t(`review.axis.${reading.axis}`)}</Text>
            <Spacer />
            <Text size="xs" tone="di">{axisNote(reading)}</Text>
          </Stack>
        {/each}
      </Stack>
    {/if}
    {#if open && mergeStep !== null}
      <Card paddingCss="var(--space-12)" gapCss="0" fid="review-merge">
        <Stack direction="row" gap={2} align="center">
          <Icon glyph={GitMerge} size={14} tone="agent-soft" />
          <Text size="md" tone="fg" weight={500}>{t("review.merge.title")}</Text>
          <Spacer />
          <Text size="xs" tone="di">{t("review.merge.method")}</Text>
        </Stack>
        <Stack paddingCss="var(--space-4) 0 var(--space-10)">
          <Text size="caption" tone="di" lineHeight="1.5">{t("review.merge.detail")}</Text>
        </Stack>
        {#if mergeStep.kind === "locked"}
          <Button variant="secondary" size="sm" block locked icon={Lock} iconSize={12}>{t(`review.merge.lock.${mergeStep.lock}`)}</Button>
        {:else if mergeStep.kind === "confirm"}
          <Stack direction="row" gap={2}>
            <Button variant="accent" size="sm" icon={GitMerge} iconSize={12} disabled={busy} onclick={() => merge(mergeStep.head)}>{t("review.merge.confirm")}</Button>
            <Button variant="ghost" size="sm" onclick={() => { confirmedHead = null; }}>{t("review.merge.cancel")}</Button>
          </Stack>
        {:else}
          <Button variant="secondary" size="sm" block icon={GitMerge} iconSize={12} disabled={busy} onclick={() => { confirmedHead = mergeStep.head; }}>{t("review.merge.action")}</Button>
        {/if}
      </Card>
    {/if}
  </Stack>
</SidePanel>
