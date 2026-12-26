<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Check, Chip, Reply, Spacer, SpeakerAvatar, Stack, TextField, WandSparkles } from "../lib/ui";
import { type AgentOption, agentInitial } from "../model/agents";
import type { ReviewThread } from "../model/reviewThreads";
import AgentLogo from "./AgentLogo.svelte";
import ReviewComment from "./ReviewComment.svelte";
import ReviewCommentCard from "./ReviewCommentCard.svelte";

interface Props {
  thread: ReviewThread;
  agents: AgentOption[];
  personName: string;
  now: number;
  busy: boolean;
  resolvable?: boolean;
  onreply: (body: string, after: () => void) => void;
  onresolve: () => void;
  onfix: () => void;
}

let { thread, agents, personName, now, busy, resolvable = false, onreply, onresolve, onfix }: Props = $props();

const { t } = useLocale();
let replying = $state(false);
let body = $state("");
const byReviewer = $derived(thread.comments[0]?.byReviewer ?? false);
const personInitial = $derived(agentInitial(personName === "" ? t("review.thread.you") : personName));

function closeReply() {
  replying = false;
  body = "";
}
</script>

<ReviewCommentCard fid="review-thread-card">
  {#each thread.comments as comment, index (index)}
    <ReviewComment author={comment.mine ? t("review.thread.you") : comment.author} body={comment.body} createdAt={comment.createdAt} {now}>
      {#snippet mark()}
        {#if comment.byReviewer}
          <AgentLogo agent={comment.author} {agents} size={13} />
        {:else if comment.mine}
          <SpeakerAvatar letter={personInitial} fill="var(--tx)" size={18} />
        {/if}
      {/snippet}
      {#snippet chips()}
        {#if comment.byReviewer}
          <Chip tone="agent">{t("review.thread.reviewer")}</Chip>
        {/if}
        {#if index === 0 && thread.axis !== null}
          <Chip tone="warn">{t(`review.axisTag.${thread.axis}`)}</Chip>
        {/if}
        {#if index === 0 && thread.resolved}
          <Chip tone="ok">{t("review.thread.resolved")}</Chip>
        {:else if index === 0 && !byReviewer}
          <Chip tone="warn">{t("review.thread.open")}</Chip>
        {/if}
      {/snippet}
      {#snippet actions()}
        {#if index === 0 && !thread.resolved}
          <Spacer />
          <Button variant="ghost" size="sm" icon={Reply} iconSize={12} onclick={() => { replying = true; }}>
            {t("review.reply.open")}
          </Button>
          {#if byReviewer}
            <Button variant="outline" size="sm" icon={WandSparkles} iconSize={12} disabled={busy} onclick={onfix}>
              {t("review.thread.fix")}
            </Button>
          {/if}
          {#if resolvable || !byReviewer}
            <Button variant="ghost" size="sm" icon={Check} iconSize={12} disabled={busy} fid="review-thread-resolve" onclick={onresolve}>
              {t("review.thread.resolve")}
            </Button>
          {/if}
        {/if}
      {/snippet}
    </ReviewComment>
  {/each}
  {#if replying && !thread.resolved}
    <Stack direction="row" gap={2} align="end">
      <TextField bind:value={body} label={t("review.reply.label")} placeholder={t("review.reply.placeholder")} />
      <Button variant="primary" size="sm" disabled={busy || body.trim() === ""} onclick={() => onreply(body.trim(), closeReply)}>
        {t("review.reply.send")}
      </Button>
      <Button variant="ghost" size="sm" onclick={closeReply}>{t("review.reply.cancel")}</Button>
    </Stack>
  {/if}
</ReviewCommentCard>
