<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Check,
  Dialog,
  MenuItem,
  MenuList,
  MessageSquare,
  Popover,
  Sparkles,
  Text,
  TextArea,
} from "../lib/ui";
import type { AgentOption } from "../model/agents";
import AgentLogo from "./AgentLogo.svelte";

interface Props {
  agents: AgentOption[];
  headSha: string;
  approved: boolean;
  busy: boolean;
  onreview: (agent: string) => void;
  onchanges: (headSha: string, body: string, after: () => void) => void;
  onapprove: (headSha: string) => void;
}

let { agents, headSha, approved, busy, onreview, onchanges, onapprove }: Props = $props();

const { t } = useLocale();
let choosing = $state(false);
let requesting = $state(false);
let requestedHead = $state("");
let body = $state("");
const ordered = $derived(
  agents.toSorted((a, b) => Number(b.defaultReviewer === true) - Number(a.defaultReviewer === true)),
);

function closeRequest() {
  requesting = false;
}

function openRequest() {
  requestedHead = headSha;
  requesting = true;
}

function sendRequest() {
  requesting = false;
  onchanges(requestedHead, body.trim(), () => {
    body = "";
  });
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
<Button variant="outline" size="sm" icon={MessageSquare} iconSize={13} disabled={busy} onclick={openRequest}>
  {t("review.requestChanges")}
</Button>
<Button variant="accent" size="sm" icon={Check} iconSize={13} iconStrokeWidth={2} disabled={busy || approved} onclick={() => onapprove(headSha)}>
  {approved ? t("review.approved") : t("review.approve")}
</Button>

{#if requesting}
  <Dialog title={t("review.requestChanges")} closeLabel={t("review.requestChanges.close")} onclose={closeRequest}>
    <TextArea bind:value={body} label={t("review.requestChanges.label")} placeholder={t("review.requestChanges.placeholder")} />
    {#snippet footer()}
      <Button variant="ghost" onclick={closeRequest}>{t("review.requestChanges.cancel")}</Button>
      <Button variant="primary" disabled={busy || body.trim() === ""} onclick={sendRequest}>{t("review.requestChanges.send")}</Button>
    {/snippet}
  </Dialog>
{/if}
