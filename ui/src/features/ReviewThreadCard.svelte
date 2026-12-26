<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Check, Chip, Code, Reply, Spacer, Stack, Text, TextField, WandSparkles } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { formatDateTime } from "../model/format";
import { inlineRuns } from "../model/markdown";
import { ageText } from "../model/reviewers";
import type { ReviewThread } from "../model/reviewThreads";
import AgentLogo from "./AgentLogo.svelte";

interface Props {
  thread: ReviewThread;
  agents: AgentOption[];
  now: number;
  busy: boolean;
  resolvable?: boolean;
  onreply: (body: string, after: () => void) => void;
  onresolve: () => void;
  onfix: () => void;
}

let { thread, agents, now, busy, resolvable = false, onreply, onresolve, onfix }: Props = $props();

const { language, t } = useLocale();
let replying = $state(false);
let body = $state("");
const byReviewer = $derived(thread.comments[0]?.byReviewer ?? false);

function closeReply() {
  replying = false;
  body = "";
}
</script>

<Card block surface="raised" paddingCss="var(--space-10) var(--space-12)" fontSize="var(--fs-13)" fid="review-thread-card">
  <Stack gap={2}>
    {#each thread.comments as comment, index (index)}
      <Stack gapCss="var(--space-4)">
        <Stack direction="row" gap={2} align="center" wrap>
          {#if comment.byReviewer}
            <AgentLogo agent={comment.author} {agents} size={13} />
          {/if}
          <Text size="md" tone="fg" weight={500} truncate minWidth="min-content" title={comment.author}>{comment.author}</Text>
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
          <Text size="xs" tone="di" wrap="nowrap" title={formatDateTime(language, comment.createdAt)}>{ageText(now, comment.createdAt, t)}</Text>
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
        </Stack>
        <Text size="md" tone="tx" wrap="pre" loose>{#each inlineRuns(comment.body) as run}{#if run.kind === "code"}<Code>{run.text}</Code>{:else if run.kind === "strong"}<Text as="strong" size="md" tone="tx" weight={600}>{run.text}</Text>{:else}{run.text}{/if}{/each}</Text>
      </Stack>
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
  </Stack>
</Card>
