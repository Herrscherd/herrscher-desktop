<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Check,
  CircleAlert,
  Dialog,
  Icon,
  MenuItem,
  MenuList,
  MessageSquare,
  Popover,
  Sparkles,
  Stack,
  Text,
  TextArea,
} from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { ChangeRequest } from "../model/changeRequest.svelte";
import type { ReviewedHead } from "../model/pr";
import AgentLogo from "./AgentLogo.svelte";

interface Props {
  agents: AgentOption[];
  head: ReviewedHead;
  approved: boolean;
  busy: boolean;
  onreview: (agent: string) => void;
  onchanges: (headSha: string, body: string, after: () => void) => void;
  onapprove: (headSha: string) => void;
}

let { agents, head, approved, busy, onreview, onchanges, onapprove }: Props = $props();

const { t } = useLocale();
let choosing = $state(false);
const request = new ChangeRequest(() => head);
const lockReason = $derived(head.kind === "locked" ? t(`review.head.${head.lock}`) : undefined);
const requestLockReason = $derived(request.lock === null ? undefined : t(`review.head.${request.lock}`));
const ordered = $derived(
  agents.toSorted((a, b) => Number(b.defaultReviewer === true) - Number(a.defaultReviewer === true)),
);

function approve() {
  if (head.kind === "shown") {
    onapprove(head.sha);
  }
}

function sendRequest() {
  const sent = request.send();
  if (sent !== null) {
    onchanges(sent.headSha, sent.body, () => {
      request.body = "";
    });
  }
}

function requestReview(agent: string) {
  choosing = false;
  onreview(agent);
}
</script>

<Popover
  open={choosing}
  label={t("review.agentReview.choose")}
  width={240}
  onclose={() => {
    choosing = false;
  }}
>
  {#snippet trigger()}
    <Button
      variant="ghost"
      size="sm"
      icon={Sparkles}
      iconSize={13}
      expanded={choosing}
      popup="dialog"
      disabled={busy || agents.length === 0}
      onclick={() => {
        choosing = !choosing;
      }}
    >
      {t("review.agentReview.request")}
    </Button>
  {/snippet}
  <MenuList>
    {#each ordered as agent (agent.name)}
      <MenuItem>
        {#snippet leading()}
          <AgentLogo agent={agent.name} {agents} size={13} />
        {/snippet}
        <Button variant="ghost" size="sm" onclick={() => requestReview(agent.name)}>
          {agent.name}
          {#if agent.defaultReviewer === true}
            <Text size="xs" tone="di">{t("review.agentReview.default")}</Text>
          {/if}
        </Button>
      </MenuItem>
    {/each}
  </MenuList>
</Popover>
<Button variant="outline" size="sm" icon={MessageSquare} iconSize={13} disabled={busy} locked={head.kind === "locked"} title={lockReason} description={lockReason} onclick={() => request.open()}>
  {t("review.requestChanges")}
</Button>
<Button variant="accent" size="sm" icon={Check} iconSize={13} iconStrokeWidth={2} disabled={busy || approved} locked={head.kind === "locked"} title={lockReason} description={lockReason} onclick={approve}>
  {approved ? t("review.approved") : t("review.approve")}
</Button>

{#if request.opened}
  <Dialog title={t("review.requestChanges")} closeLabel={t("review.requestChanges.close")} onclose={() => request.close()}>
    <TextArea bind:value={request.body} label={t("review.requestChanges.label")} placeholder={t("review.requestChanges.placeholder")} />
    {#if requestLockReason !== undefined}
      <Stack direction="row" gap={2} align="center" fid="review-request-lock">
        <Icon glyph={CircleAlert} size={14} tone="warn" />
        <Text size="sm" tone="tx" wrap="words" role="status">{requestLockReason}</Text>
      </Stack>
    {/if}
    {#snippet footer()}
      <Button variant="ghost" onclick={() => request.close()}>{t("review.requestChanges.cancel")}</Button>
      <Button variant="primary" disabled={busy || request.body.trim() === ""} locked={request.lock !== null} title={requestLockReason} description={requestLockReason} onclick={sendRequest}>{t("review.requestChanges.send")}</Button>
    {/snippet}
  </Dialog>
{/if}
