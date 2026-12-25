<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Bot,
  Button,
  Card,
  CircleAlert,
  Column,
  Composer,
  DashedNote,
  Dock,
  EmptyState,
  Icon,
  Kbd,
  Laptop,
  LoaderCircle,
  MessageSquare,
  QueuedLine,
  ScrollArea,
  Stack,
  Step,
  SvgMark,
  Text,
  Unplug,
} from "../lib/ui";
import { capKindOf, spendOf } from "../model/cap";
import { isTurnRunning } from "../model/events";
import { detailOrNoDetail, failureLead } from "../model/failure";
import { contextRatio } from "../model/overview";
import { queuedTexts } from "../model/queue";
import type { Registry } from "../model/registry.svelte";
import type { Session } from "../model/sessions";
import { parentChain } from "../model/subagents";
import { hasThread, launchPoints, threadRows } from "../model/threads";
import { groupTranscript, withoutAwaitedTool } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import ApprovalCard from "./ApprovalCard.svelte";
import AttachedFiles from "./AttachedFiles.svelte";
import CapCard from "./CapCard.svelte";
import ComposerContext from "./ComposerContext.svelte";
import GatewayMark from "./GatewayMark.svelte";
import LineageBanner from "./LineageBanner.svelte";
import { capComposerLabel } from "./status";
import ThreadCards from "./ThreadCards.svelte";
import TranscriptBlocks from "./TranscriptBlocks.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  session: Session;
  account: string;
  model: string;
  effort: string;
  placeholder: string;
  asThreads?: boolean;
  onthread: (name: string) => void;
  notices?: Snippet | undefined;
}

let {
  workspace,
  registry,
  session,
  account,
  model,
  effort,
  placeholder,
  asThreads = false,
  onthread,
  notices = undefined,
}: Props = $props();

const { t } = useLocale();
const transcript = $derived(workspace.transcript);
const pendingApproval = $derived(workspace.approvalFor(session.name));
const blocks = $derived(groupTranscript(withoutAwaitedTool(transcript.entries, pendingApproval)));
const running = $derived(isTurnRunning(transcript));
const offline = $derived(!workspace.online);
const archived = $derived(session.status === "archived");
const ancestors = $derived(parentChain(workspace.sessions, session.name));
const agentRows = $derived(threadRows(workspace.sessions, session.name, (name) => workspace.signalsOf(name)));
const launches = $derived(launchPoints(blocks, agentRows.filter(hasThread)));
const queued = $derived(workspace.queued?.session === session.name ? workspace.queued : null);
const pendingTexts = $derived(queuedTexts(workspace.pending, session.name));
const working = $derived(running && !offline && pendingApproval === null);
const activity = $derived(transcript.activity === "" ? t("conversation.working") : transcript.activity);
const lastBlock = $derived(blocks.at(-1));
const agentStreaming = $derived(lastBlock !== undefined && lastBlock.kind !== "user");
const capKind = $derived(capKindOf(session));
const capSpend = $derived(capKind === "cost" ? spendOf(session) : null);
const composerBusy = $derived(workspace.sending || workspace.raising || workspace.stopping);
const brand = $derived(registry.brandMark(session.agent));
const composerPlaceholder = $derived.by(() => {
  if (archived) {
    return t("composer.archived");
  }
  if (offline) {
    return t("composer.offline");
  }
  if (capKind !== null && !running) {
    return t(capComposerLabel[capKind]);
  }
  return running ? t("composer.queueing") : placeholder;
});
</script>

{#snippet threadsAfter(stepsKey: string)}
  <ThreadCards rows={launches.afterSteps.get(stepsKey) ?? []} daemonNow={workspace.daemonNow} onopen={onthread} />
{/snippet}

{#snippet warning(text: string)}
  <Column>
    <Card tone="warn"><Step glyph={Unplug} tone="warn">{text}</Step></Card>
  </Column>
{/snippet}

{#if ancestors.length > 0}
  <Column>
    <LineageBanner {ancestors} onopen={(name) => workspace.select(name)} />
  </Column>
{/if}
<ScrollArea label={t("conversation.label")} fid="conversation" stickToEnd>
  {#if transcript.entries.length === 0}
    <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
  {:else}
    <Column>
      <TranscriptBlocks
        {blocks}
        agent={session.agent}
        {account}
        {model}
        {effort}
        liveActivity={working ? activity : null}
        daemonNow={workspace.daemonNow}
        gatewayChecks={workspace.gatewayChecks}
        afterSteps={threadsAfter}
        threadCountAfter={(stepsKey) => launches.afterSteps.get(stepsKey)?.length ?? 0}
      />
      <ThreadCards rows={launches.unplaced} daemonNow={workspace.daemonNow} onopen={onthread} />
      {#if working && !agentStreaming}
        <Step glyph={LoaderCircle} spin>{activity}</Step>
      {/if}
      {#if pendingApproval !== null}
        {#key pendingApproval.id}
          <ApprovalCard
            {registry}
            session={session.name}
            approval={pendingApproval}
            inWorktree={session.worktree !== ""}
            gateways={session.gateways}
            gatewayChecks={workspace.gatewayChecks}
            risk={workspace.approvalRisk(pendingApproval)}
            remaining={workspace.approvalRemaining(pendingApproval)}
            busy={workspace.answeringApproval !== null}
            {offline}
            notice={workspace.approvalNotice?.id === pendingApproval.id ? workspace.approvalNotice.notice : null}
            onanswer={(scope, reason) => void workspace.answerApproval(pendingApproval, scope, reason)}
          />
        {/key}
      {/if}
      {#if capKind !== null}
        <CapCard
          kind={capKind}
          spend={capSpend}
          hasDraft={workspace.draft.trim() !== ""}
          raising={workspace.raising}
          stopping={workspace.stopping}
          {offline}
          onraise={() => workspace.raiseCostCap()}
          onstop={() => workspace.stopHere()}
        />
      {/if}
      {#if offline}
        <DashedNote>{t("conversation.resumeLater")}</DashedNote>
      {/if}
    </Column>
  {/if}
</ScrollArea>
{#if workspace.followFailure && !offline}
  {@render warning(
    workspace.followFailure.code === "protocol_unsupported"
      ? failureLead(workspace.followFailure, t)
      : t("conversation.followLost"),
  )}
{/if}
{#if workspace.appFollowLost && !offline}
  {@render warning(workspace.appFollowRefused ? t("failure.protocol_unsupported") : t("conversation.appFollowLost"))}
{/if}
{#if workspace.unknownEventTypes.length > 0 || workspace.malformedEvent}
  <Column>
    {#if workspace.unknownEventTypes.length > 0}
      <Card tone="warn">
        <Step glyph={CircleAlert} tone="warn">{t("events.unknownTypes", { types: workspace.unknownEventTypes.join(", ") })}</Step>
      </Card>
    {/if}
    {#if workspace.malformedEvent}
      <Card tone="warn">
        <Step glyph={CircleAlert} tone="warn">{t("events.malformed")}</Step>
      </Card>
    {/if}
  </Column>
{/if}
{@render notices?.()}
{#if workspace.visibleSendNotice}
  <Column>
    <Card tone="err">
      <Text size="md" weight={500} tone="fg">{t("composer.refused")}</Text>
      <Text size="md" tone="mu">
        {workspace.visibleSendNotice.kind === "refused"
          ? detailOrNoDetail(workspace.visibleSendNotice.reason, t)
          : failureLead(workspace.visibleSendNotice.failure, t)}
      </Text>
    </Card>
  </Column>
{/if}
<Dock>
  <ComposerContext rows={agentRows} {asThreads} contextRatio={contextRatio(workspace.infoOf(session.name))} />
  {#if queued !== null || pendingTexts.length > 0}
    <Stack gap={2} paddingCss="0 0 var(--space-8)">
      {#if queued !== null}
        <QueuedLine label={t("composer.queued")} text={queued.text}>
          {#snippet actions()}
            <Button variant="ghost" size="sm" onclick={() => workspace.unqueue()}>{t("composer.unqueue")}</Button>
          {/snippet}
        </QueuedLine>
      {/if}
      {#each pendingTexts as text, index (index)}
        <QueuedLine label={t("composer.inQueue")} {text} />
      {/each}
    </Stack>
  {/if}
  <AttachedFiles attachments={workspace.attachments} disabled={composerBusy} />
  <Composer
    bind:value={workspace.draft}
    label={t("composer.label")}
    placeholder={composerPlaceholder}
    sendLabel={t("composer.send")}
    attachLabel={t("composer.attach")}
    onattach={() => workspace.attachments.choose()}
    disabled={archived || queued !== null}
    busy={composerBusy}
    {running}
    stopLabel={t("composer.stop")}
    onstop={() => workspace.interrupt()}
    onsubmit={(text) => workspace.send(text)}
  >
    {#snippet toolbar()}
      <Stack direction="row" align="center" gapCss="var(--space-6)" paddingCss="0 var(--space-8)">
        {#if brand === null}
          <Icon glyph={Bot} size={13} tone="agent" />
        {:else}
          <SvgMark svg={brand} size={13} />
        {/if}
        {#if model !== ""}
          <Text size="sm">{model}</Text>
        {/if}
        {#if effort !== ""}
          <Text size="sm" tone="di">{effort}</Text>
        {/if}
      </Stack>
      <Stack direction="row" align="center" gapCss="var(--space-6)" paddingCss="0 var(--space-8)">
        <Icon glyph={Laptop} size={13} tone="mu" />
        <Text size="sm" tone="mu">{session.host === "" ? t("newSession.hostLocal") : session.host}</Text>
      </Stack>
    {/snippet}
    {#snippet status()}
      {#if session.gateways.length > 0}
        <Stack direction="row" align="center" gapCss="var(--space-4)" paddingCss="0 var(--space-8)">
          {#each session.gateways as gateway (gateway)}
            <GatewayMark svg={registry.brandMark(gateway)} size={12} />
          {/each}
          <Text size="xs" tone="di">{t("composer.mirrored")}</Text>
        </Stack>
      {/if}
    {/snippet}
    {#snippet hint()}
      <Kbd>{t("composer.escape")}</Kbd>
      {t("composer.interruptHint")}
    {/snippet}
  </Composer>
</Dock>
