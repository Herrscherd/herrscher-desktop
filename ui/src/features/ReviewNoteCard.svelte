<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import type { LineNote } from "../model/preReview";
import AgentLogo from "./AgentLogo.svelte";
import ReviewComment from "./ReviewComment.svelte";
import ReviewCommentCard from "./ReviewCommentCard.svelte";

interface Props {
  note: LineNote;
  agents: AgentOption[];
  now: number;
}

let { note, agents, now }: Props = $props();

const { t } = useLocale();
</script>

<ReviewCommentCard fid="review-note-card">
  <ReviewComment author={note.agent} body={note.body} createdAt={note.createdAt} {now}>
    {#snippet mark()}
      <AgentLogo agent={note.agent} {agents} size={13} />
    {/snippet}
    {#snippet chips()}
      <Chip tone="agent">{t("review.thread.note")}</Chip>
    {/snippet}
  </ReviewComment>
</ReviewCommentCard>
