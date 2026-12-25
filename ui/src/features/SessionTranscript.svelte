<script lang="ts">
import type { Snippet } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  CircleAlert,
  Code,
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
  Notice,
  Pencil,
  QueuedLine,
  ScrollArea,
  Stack,
  Step,
  Text,
  Unplug,
} from "../lib/ui";
import { capKindOf, spendOf } from "../model/cap";
import { daemonResource } from "../model/daemonResource.svelte";
import { appendDictated } from "../model/dictation";
import { isTurnRunning } from "../model/events";
import { detailOrNoDetail, failureDetail, failureLead } from "../model/failure";
import { inlineRuns } from "../model/markdown";
import { contextRatio } from "../model/overview";
import { queuedTexts } from "../model/queue";
import type { Registry } from "../model/registry.svelte";
import { isSessionBusy, runSessionAction } from "../model/sessionAction";
import { approvalOptions, loadSessionMode, setSessionMode } from "../model/sessionMode";
import type { Session } from "../model/sessions";
import { parentChain } from "../model/subagents";
import { hasThread, launchPoints, threadRows } from "../model/threads";
import { groupTranscript, withoutAwaitedTool } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import ApprovalCard from "./ApprovalCard.svelte";
import AttachedFiles from "./AttachedFiles.svelte";
import CapCard from "./CapCard.svelte";
import ChoicePicker from "./ChoicePicker.svelte";
import ComposerContext from "./ComposerContext.svelte";
import DictateButton from "./DictateButton.svelte";
import GatewayMark from "./GatewayMark.svelte";
import LineageBanner from "./LineageBanner.svelte";
import SessionHostMove from "./SessionHostMove.svelte";
import SessionModelMenu from "./SessionModelMenu.svelte";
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

const { language, t } = useLocale();
const transcript = $derived(workspace.transcript);
const pendingApproval = $derived(workspace.approvalFor(session.name));
const blocks = $derived(groupTranscript(withoutAwaitedTool(transcript.entries, pendingApproval)));
const running = $derived(isTurnRunning(transcript));
const offline = $derived(!workspace.online);
const archived = $derived(session.status === "archived");
const ancestors = $derived(parentChain(workspace.sessions, session.name));
const agentRows = $derived(threadRows(workspace.sessions, session.name, (name) => workspace.signalsOf(name)));
const launches = $derived(launchPoints(blocks, asThreads ? agentRows.filter(hasThread) : []));
const queued = $derived(workspace.queued?.session === session.name ? workspace.queued : null);
const pendingTexts = $derived(queuedTexts(workspace.pending, session.name));
const working = $derived(running && !offline && pendingApproval === null);
const activity = $derived(transcript.activity === "" ? t("conversation.working") : transcript.activity);
const lastBlock = $derived(blocks.at(-1));
const agentStreaming = $derived(lastBlock !== undefined && lastBlock.kind !== "user");
const capKind = $derived(capKindOf(session));
const capSpend = $derived(capKind === "cost" ? spendOf(session) : null);
const composerBusy = $derived(workspace.sending || workspace.raising || workspace.stopping);
const modeRead = daemonResource(() => loadSessionMode(session.name, language), {
  online: () => workspace.online,
  key: () => session.name,
});
let modeFailure = $state<Failure | null>(null);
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
  return running && pendingApproval === null ? t("composer.queueing") : placeholder;
});

$effect(() => {
  void session.name;
  modeFailure = null;
});

function plainText(source: string): string {
  return inlineRuns(source).map((run) => run.text).join("");
}

async function changeMode(mode: string) {
  const target = session.name;
  const outcome = await runSessionAction(target, () => setSessionMode(target, mode, language));
  if (outcome.status === "busy" || target !== session.name) {
    return;
  }
  modeFailure = outcome.failure;
  await modeRead.reload();
}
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
{#if modeFailure !== null}
  <Column>
    <Notice lead={failureLead(modeFailure, t)} detail={failureDetail(modeFailure, t)} />
  </Column>
{/if}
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
{#snippet guide()}
  {#each inlineRuns(composerPlaceholder) as run, index (index)}
    {#if run.kind === "code"}<Code>{run.text}</Code>{:else}{run.text}{/if}
  {/each}
{/snippet}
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
    placeholder={plainText(composerPlaceholder)}
    {guide}
    sendLabel={t("composer.send")}
    attachLabel={t("composer.attach")}
    onattach={() => workspace.attachments.choose()}
    disabled={archived || queued !== null}
    busy={composerBusy}
    running={running && pendingApproval === null}
    stopLabel={t("composer.stop")}
    onstop={() => workspace.interrupt()}
    onsubmit={(text) => workspace.send(text)}
  >
    {#snippet toolbar()}
      <SessionModelMenu
        vendor={session.agent}
        {model}
        {effort}
        {account}
        accounts={workspace.usageLimits}
        disabled={offline || archived}
        onaccount={(name) => void workspace.setAccount(session.name, name)}
      />
      {#if modeRead.value !== null}
        <ChoicePicker
          bind:value={() => modeRead.value ?? "", (mode) => void changeMode(mode)}
          label={t("newSession.approvals")}
          options={approvalOptions(t)}
          icon={Pencil}
          disabled={offline || archived || isSessionBusy(session.name)}
        />
      {/if}
      <SessionHostMove {session} hosts={workspace.hostRows} disabled={offline || archived}>
        <Icon glyph={Laptop} size={13} />
        <Text size="sm" tone="mu">{session.host === "" ? t("session.hostLocal") : session.host}</Text>
      </SessionHostMove>
    {/snippet}
    {#snippet status()}
      {#if session.gateways.length > 0}
        <Stack direction="row" align="center" gapCss="var(--space-4)" paddingCss="0 var(--space-6) 0 0">
          {#each session.gateways as gateway (gateway)}
            <GatewayMark svg={registry.brandMark(gateway)} size={12} />
          {/each}
          <Text size="xs" tone="di">{t("composer.mirrored")}</Text>
        </Stack>
      {/if}
    {/snippet}
    {#snippet dictation()}
      <DictateButton
        disabled={archived || composerBusy}
        ontext={(spoken) => {
          workspace.draft = appendDictated(workspace.draft, spoken);
        }}
      />
    {/snippet}
    {#snippet hint()}
      <Kbd>{t("composer.escape")}</Kbd>
      {t("composer.interruptHint")}
    {/snippet}
  </Composer>
</Dock>
