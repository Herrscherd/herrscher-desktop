<script lang="ts">
import { type Snippet, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { namedParts } from "../i18n/namedParts";
import {
  Button,
  Card,
  CircleAlert,
  Clock,
  Column,
  Composer,
  DashedNote,
  Dock,
  EmptyState,
  Icon,
  Kbd,
  ListPlus,
  LoaderCircle,
  MessageSquare,
  QueuedLine,
  ScrollArea,
  Stack,
  Step,
  Text,
  Unplug,
  WifiOff,
} from "../lib/ui";
import { capKindOf, spendOf, stepsBeforeStop } from "../model/cap";
import { agentPaints } from "../model/channel";
import { Dictation, speechRecognizerOf, withHeard } from "../model/dictation.svelte";
import { isTurnRunning } from "../model/events";
import { failureLead } from "../model/failure";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { hostValueOf } from "../model/hostMove";
import { isHostMissing } from "../model/hosts";
import { launcherNameOf } from "../model/launcher";
import { inlineRuns } from "../model/markdown";
import { contextRatio } from "../model/overview";
import { agentRoute, settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { type Session, titleOf } from "../model/sessions";
import { SessionTools } from "../model/sessionTools.svelte";
import { parentChain } from "../model/subagents";
import { hasThread, launchPoints, threadRows } from "../model/threads";
import { clockOfDay } from "../model/time";
import { type GrantEntry, groupTranscript, withoutAwaitedTool } from "../model/transcript";
import { runningForText } from "../model/turnClock";
import { shortVendorNames } from "../model/vendors";
import type { Workspace } from "../model/workspace.svelte";
import ApprovalCard from "./ApprovalCard.svelte";
import AttachedFiles from "./AttachedFiles.svelte";
import CapCard from "./CapCard.svelte";
import ComposerContext from "./ComposerContext.svelte";
import { ComposerCompletions } from "./composerCompletions.svelte";
import DictateButton from "./DictateButton.svelte";
import FileMenu from "./FileMenu.svelte";
import { FileCompletion } from "./fileCompletion.svelte";
import GatewayMark from "./GatewayMark.svelte";
import GrantRow from "./GrantRow.svelte";
import { hostGlyph } from "./hostGlyph";
import LineageBanner from "./LineageBanner.svelte";
import MentionMenu from "./MentionMenu.svelte";
import { MentionCompletion } from "./mentionCompletion.svelte";
import NamedSentence from "./NamedSentence.svelte";
import RichRuns from "./RichRuns.svelte";
import SendNoticeCard from "./SendNoticeCard.svelte";
import SessionApprovals from "./SessionApprovals.svelte";
import SessionHostMove from "./SessionHostMove.svelte";
import SessionModel from "./SessionModel.svelte";
import SessionToolsChip from "./SessionToolsChip.svelte";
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
  asThreads = false,
  onthread,
  notices = undefined,
}: Props = $props();

const { language, t } = useLocale();
const overlay = fixtureOverlay();
let composer = $state<Composer | undefined>(undefined);
const mentionListId = $props.id();
const composerSource = {
  get text() {
    return workspace.draft;
  },
  get session() {
    return session;
  },
  get projects() {
    return workspace.projects;
  },
  write: (text: string, caret: number) => composer?.write(text, caret),
};
const mentions = new MentionCompletion(mentionListId, language, composerSource);
const files = new FileCompletion(`${mentionListId}-files`, language, composerSource);
const completions = new ComposerCompletions(mentions, files);
const transcript = $derived(workspace.transcript);
const pendingApproval = $derived(
  workspace.signalsOf(session.name).awaiting ? workspace.approvalFor(session.name) : null,
);
const blocks = $derived(groupTranscript(withoutAwaitedTool(transcript.entries, pendingApproval)));
const running = $derived(isTurnRunning(transcript));
const offline = $derived(!workspace.online);
const blocked = $derived(offline ? t("daemon.awaitingLink") : undefined);
const knownAt = $derived(workspace.knownAt === null ? null : clockOfDay(workspace.knownAt, language));
const archived = $derived(session.status === "archived");
const ancestors = $derived(parentChain(workspace.sessions, session.name));
const rootAncestor = $derived(ancestors.at(0));
const vendorName = shortVendorNames();
const tools = new SessionTools({
  language,
  health: {
    readSelfTools: (spoken) => workspace.health.readSelfTools(spoken),
  },
  online: () => workspace.online,
  session: () => session,
  ancestors: () => ancestors,
  refresh: () => workspace.refresh(),
  opened: overlay?.sessionTools ?? false,
});
const agentRows = $derived(threadRows(workspace.sessions, session.name, (name) => workspace.signalsOf(name)));
const launches = $derived(launchPoints(blocks, asThreads ? agentRows.filter(hasThread) : []));
const held = $derived(workspace.heldFor(session.name));
const waitingLines = $derived(workspace.waitingLines);
const working = $derived(running && !offline && pendingApproval === null);
const activity = $derived(transcript.activity === "" ? t("conversation.working") : transcript.activity);
const lastBlock = $derived(blocks.at(-1));
const agentStreaming = $derived(lastBlock !== undefined && lastBlock.kind !== "user");
const capKind = $derived(capKindOf(session));
const capSpend = $derived(capKind === "cost" ? spendOf(session) : null);
const hostMissing = $derived(isHostMissing(session.host, workspace.hostRows));
const sessionHost = $derived(workspace.hostRows.find((host) => hostValueOf(host) === session.host));
const composerBusy = $derived(workspace.sending || workspace.raising || workspace.switching || workspace.stopping);
const brand = $derived(registry.brandMark(session.agent));
const composerPlaceholder = $derived.by(() => {
  if (archived) {
    return t("composer.archived");
  }
  if (capKind !== null && !running) {
    return t(capComposerLabel[capKind]);
  }
  return working ? (workspace.waiting.sendsNow ? queueingKeys : t("composer.queueing")) : guidance;
});
const contextShare = $derived(contextRatio(workspace.infoOf(session.name)));
const approvalMode = $derived(workspace.sessionModes[session.name]);
const dictation = new Dictation(speechRecognizerOf(window));

$effect(() => {
  const name = session.name;
  if (workspace.online) {
    untrack(() => void workspace.loadSessionMode(name));
  }
});

$effect(() => workspace.showConversation(session.name));

$effect(() => {
  const places = mentions.neededPlaces;
  if (workspace.online) {
    untrack(() => mentions.load(places));
  }
});

const shownSession = $derived(session.name);
$effect.pre(() => {
  void shownSession;
  untrack(() => completions.leave());
});

untrack(() => {
  if (overlay?.mention !== undefined) {
    workspace.draft = overlay.mention;
  }
});

const heldByFixture = overlay?.held;
$effect(() => {
  const { connection } = workspace;
  if (heldByFixture !== undefined && connection.state === "offline" && connection.attempt > 0) {
    workspace.held = heldByFixture;
  }
});

$effect(() => {
  void session.name;
  return () => dictation.cancel();
});
</script>

{#snippet tokenMenu()}
  {#if completions.current === files}
    <FileMenu {workspace} completion={files} />
  {:else}
    <MentionMenu {workspace} {session} completion={mentions} />
  {/if}
{/snippet}

{#snippet guidance()}
  <RichRuns parts={inlineRuns(t("composer.placeholder"))} />
{/snippet}

{#snippet queueingKeys()}
  <NamedSentence parts={namedParts(["Ctrl ↵"], language, (keys) => t("composer.queueingNow", { keys }))}>
    {#snippet named(keys)}{#each keys.split(" ") as key, index (key)}<Kbd decorative joined={index > 0}>{key}</Kbd>{/each}{/snippet}
  </NamedSentence>
{/snippet}

{#snippet grantRow(entry: GrantEntry)}
  <GrantRow
    {entry}
    checks={workspace.gatewayChecks}
    revocable={workspace.grants.isRevocable(entry.subject)}
    revoking={workspace.grants.revoking !== null}
    {blocked}
    onrevoke={() => void workspace.revokeGrant(entry.subject)}
  />
{/snippet}

{#snippet dictate()}
  <DictateButton
    {dictation}
    disabled={archived || composerBusy}
    onheard={(phrase) => {
      workspace.draft = withHeard(workspace.draft, phrase);
    }}
  />
{/snippet}

{#snippet threadsAfter(stepsKey: string)}
  <ThreadCards rows={launches.afterSteps.get(stepsKey) ?? []} daemonNow={workspace.daemonNow} onopen={onthread} />
{/snippet}

{#snippet warning(text: string)}
  <Column>
    <Card tone="warn"><Step glyph={Unplug} tone="warn">{text}</Step></Card>
  </Column>
{/snippet}

{#if rootAncestor !== undefined}
  <Column>
    <LineageBanner
      name={session.name}
      launcher={launcherNameOf(ancestors, workspace.health.snapshot, t)}
      title={titleOf(rootAncestor)}
      access={session.toolAccess}
      color={agentPaints(workspace.sessions, rootAncestor.name).get(session.name)?.color}
      {blocked}
      onopen={() => workspace.select(rootAncestor.name)}
    />
  </Column>
{/if}
<ScrollArea label={t("conversation.label")} fid="conversation" stickToEnd topInset={transcript.entries.length > 0}>
  {#if transcript.entries.length === 0}
    <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
  {:else}
    <Column paddingCss="0 var(--space-24) var(--space-16)">
      <TranscriptBlocks
        {blocks}
        agent={session.agent}
        {account}
        {model}
        {effort}
        liveActivity={working ? activity : null}
        runningFor={runningForText(session, workspace.daemonNow, t)}
        lastKnown={running ? knownAt : null}
        {grantRow}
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
            threadBeside={asThreads}
            notice={workspace.approvalNotice?.id === pendingApproval.id ? workspace.approvalNotice.notice : null}
            onanswer={(scope, reason) => void workspace.answerApproval(pendingApproval, scope, reason)}
          />
        {/key}
      {/if}
      {#if capKind !== null}
        <CapCard
          kind={capKind}
          spend={capSpend}
          inWorktree={session.worktree !== ""}
          step={stepsBeforeStop(blocks)}
          stoppedAt={transcript.pausedAt}
          spareEngine={workspace.spareEngine}
          spareEngineMark={workspace.spareEngine === null ? null : registry.brandMark(workspace.spareEngine)}
          switchedEngine={workspace.switchedEngineOf(session.name)}
          raising={workspace.raising}
          switching={workspace.switching}
          stopping={workspace.stopping}
          {offline}
          onraise={() => workspace.raiseCostCap()}
          onswitch={() => workspace.resumeOnSpareEngine()}
          onstop={() => workspace.stopHere()}
        />
      {/if}
      {#if offline && running}
        <DashedNote icon={WifiOff}>{t("conversation.resumeLater")}</DashedNote>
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
  <Column><SendNoticeCard notice={workspace.visibleSendNotice} /></Column>
{/if}
{#if dictation.failure !== null}
  <Column>
    <Card tone="err"><Text size="md" tone="fg">{t(`composer.dictate.${dictation.failure}`)}</Text></Card>
  </Column>
{/if}
{#snippet sessionTools()}
  <SessionToolsChip
    {tools}
    asker={vendorName(session.agent)}
    onmanage={() => registry.open(settingsRoute("mcp"))}
    onagent={(agent) => registry.open(agent === "" ? settingsRoute("mcp") : agentRoute(agent, "tools"))}
  />
{/snippet}
<Dock>
  <ComposerContext rows={agentRows} {asThreads} contextRatio={contextShare} unknownSince={knownAt} tools={!archived && tools.shown ? sessionTools : undefined} />
  {#if held.length > 0 || waitingLines.length > 0}
    <Stack gap={2} paddingCss="0 0 var(--space-8)">
      {#each held as message, index (message)}
        <QueuedLine fid={index === 0 ? "held-message" : undefined} icon={Clock} label={t("composer.queued")} text={message.text}>
          {#snippet actions()}
            <Button variant="ghost" size="sm" onclick={() => workspace.unhold(message)}>{t("composer.unqueue")}</Button>
          {/snippet}
        </QueuedLine>
      {/each}
      {#each waitingLines as line, index (line.id ?? index)}
        <QueuedLine icon={ListPlus} label={t("composer.inQueue")} text={line.shown}>
          {#snippet actions()}
            {#if line.editable}
              <Button variant="ghost" size="sm" disabled={workspace.waiting.busy} {blocked} onclick={() => void workspace.editWaiting(line)}>{t("composer.editWaiting")}</Button>
            {/if}
            {#if line.id !== null && workspace.waiting.sendsWaitingNow}
              <Button variant="secondary" size="sm" disabled={workspace.waiting.busy} {blocked} onclick={() => void workspace.sendWaitingNow(line)}>{t("composer.sendWaitingNow")}</Button>
            {/if}
          {/snippet}
        </QueuedLine>
      {/each}
    </Stack>
  {/if}
  <AttachedFiles attachments={workspace.attachments} disabled={composerBusy} />
  <Composer
    bind:this={composer}
    completion={completions}
    panel={completions.open ? tokenMenu : undefined}
    initiallyFocused={overlay?.mention !== undefined}
    bind:value={workspace.draft}
    label={t("composer.label")}
    placeholder={composerPlaceholder}
    sendLabel={t("composer.send")}
    attachLabel={t("composer.attach")}
    onattach={() => workspace.attachments.choose()}
    disabled={archived}
    busy={composerBusy}
    running={working}
    dictate={dictation.available ? dictate : undefined}
    stopLabel={t("composer.stop")}
    onstop={() => workspace.interrupt()}
    onsubmit={(text) => workspace.send(text)}
    onsubmitnow={(text) => workspace.sendNow(text)}
    onempty={() => workspace.attachments.needText()}
  >
    {#snippet toolbar()}
      {#if session.agent !== ""}
        <SessionModel
          agent={session.agent}
          {brand}
          {model}
          {effort}
          {account}
          contextPercent={contextShare === null ? null : Math.round(contextShare * 100)}
          accounts={workspace.usageLimits}
          {blocked}
          onaccount={(chosen) => void workspace.setAccount(session.name, chosen)}
        />
      {/if}
      {#if approvalMode !== undefined}
        <SessionApprovals mode={approvalMode} {blocked} onchange={(mode) => void workspace.setSessionMode(session.name, mode)} />
      {/if}
      <SessionHostMove
        {session}
        hosts={workspace.hostRows}
        sessionHosts={workspace.sessions.map((row) => row.host)}
        {blocked}
        align="lane"
        chevron
        initiallyOpen={overlay?.hostMove ?? false}
        onmoved={() => workspace.refresh()}
        onaddhost={() => registry.open(settingsRoute("hosts"))}
      >
        {#snippet content({ open })}
          <Icon glyph={hostGlyph(sessionHost)} size={13} />
          <Text tone={hostMissing ? "err" : open ? "fg" : "mu"} size="sm" truncate>{session.host === "" ? t("composer.hostLocal") : session.host}</Text>
          {#if hostMissing}
            <Text tone="err" size="xs">{t("newSession.hostUnavailable")}</Text>
          {/if}
        {/snippet}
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
    {#snippet hint()}
      <Kbd>{t("composer.escape")}</Kbd>
      {t("composer.interruptHint")}
    {/snippet}
  </Composer>
</Dock>
