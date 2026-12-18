<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Chip,
  CircleAlert,
  Column,
  Composer,
  Crumb,
  DashedNote,
  Dock,
  Ellipsis,
  EmptyState,
  IconButton,
  Kbd,
  LoaderCircle,
  MessageSquare,
  Pane,
  PanelLeft,
  PanelRight,
  PanelRightOpen,
  Pill,
  QueuedLine,
  ScrollArea,
  Segmented,
  Separator,
  Spacer,
  SquareTerminal,
  Step,
  Text,
  ToggleChip,
  Unplug,
} from "../lib/ui";
import { capKindOf, spendOf } from "../model/cap";
import { shortcutKeysOf, shortcutOf } from "../model/commandShortcuts";
import { effortText } from "../model/efforts";
import { isTurnRunning } from "../model/events";
import { detailOrNoDetail, failureLead } from "../model/failure";
import { focusSummary } from "../model/focus";
import { terminalCommand } from "../model/follow";
import { formatDollars } from "../model/format";
import { contextRatio } from "../model/overview";
import { projectMarkOf, projectMonogram } from "../model/projects";
import { queuedTexts } from "../model/queue";
import { reviewRoute, settingsRoute, subagentsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { loadChangesSummary } from "../model/review";
import { titleOf } from "../model/sessions";
import { parentChain, subagentsOf, subagentThread } from "../model/subagents";
import type { SurfacePickerState } from "../model/surfacePicker.svelte";
import { groupTranscript } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import ApprovalCard from "./ApprovalCard.svelte";
import CapCard from "./CapCard.svelte";
import ComposerContext from "./ComposerContext.svelte";
import FollowMenu from "./FollowMenu.svelte";
import HomeWidgets from "./HomeWidgets.svelte";
import LineageBanner from "./LineageBanner.svelte";
import LinkBanner from "./LinkBanner.svelte";
import SubagentThread from "./SubagentThread.svelte";
import { capComposerLabel, sessionLook } from "./status";
import TranscriptBlocks from "./TranscriptBlocks.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  sidebarOpen: boolean;
  panelOpen: boolean;
  focused: boolean;
  sidebarOverlay: boolean;
  onshowsidebar: () => void;
  ontogglepanel: () => void;
  ontogglefocus: () => void;
  onopenpalette: () => void;
  surfaces: SurfacePickerState;
  side?: Snippet | undefined;
}

let {
  workspace,
  registry,
  sidebarOpen,
  panelOpen,
  focused,
  sidebarOverlay,
  onshowsidebar,
  ontogglepanel,
  ontogglefocus,
  onopenpalette,
  surfaces,
  side,
}: Props = $props();

let terminalCopyFailed = $state(false);

async function copyTerminal() {
  try {
    await navigator.clipboard.writeText(terminalCommand);
    terminalCopyFailed = false;
  } catch {
    terminalCopyFailed = true;
  }
}

const { language, t } = useLocale();

const gatewayChecks = $derived(workspace.gatewayChecks);
const session = $derived(workspace.selected);
const selectedInfo = $derived(session ? workspace.infoOf(session.name) : null);
const summary = $derived(session === null ? null : focusSummary(session));
const focusShortcut = $derived(shortcutOf("focus", globalThis.navigator?.platform ?? "", registry.shortcuts));
const costText = $derived(summary === null ? "" : formatDollars(language, summary.cost));
const contextPercent = $derived.by(() => {
  const ratio = contextRatio(selectedInfo ?? null);
  return ratio === null ? null : Math.round(ratio * 100);
});
const toolbarModel = $derived(
  [selectedInfo?.model ?? "", effortText(selectedInfo?.effort ?? "", t)].filter((part) => part !== "").join(", "),
);
const transcript = $derived(workspace.transcript);
const blocks = $derived(groupTranscript(transcript.entries));
const running = $derived(isTurnRunning(transcript));
const project = $derived(session ? (session.project === "" ? t("session.noProject") : session.project) : "");
const taskTitle = $derived(session === null ? "" : titleOf(session));
const archived = $derived(session?.status === "archived");
const subagents = $derived(session ? subagentsOf(workspace.sessions, session.name) : []);
const ancestors = $derived(session ? parentChain(workspace.sessions, session.name) : []);
const thread = $derived(session ? subagentThread(workspace.sessions, session.name, workspace.daemonNow) : []);
const offline = $derived(!workspace.online);
const queued = $derived(
  workspace.queued !== null && workspace.queued.session === session?.name ? workspace.queued : null,
);
const pendingTexts = $derived(session ? queuedTexts(workspace.pending, session.name) : []);
const activity = $derived(transcript.activity === "" ? t("conversation.working") : transcript.activity);
const lastBlock = $derived(blocks.at(-1));
const agentStreaming = $derived(lastBlock !== undefined && lastBlock.kind !== "user");
const capKind = $derived(session === null ? null : capKindOf(session));
const capSpend = $derived(session === null || capKind !== "cost" ? null : spendOf(session));
const capPaused = $derived(capKind !== null && !running);
const awaiting = $derived(session !== null && workspace.awaitingApproval(session.name));
const pendingApproval = $derived(session === null ? null : workspace.approvalFor(session.name));
const headerSignals = $derived({
  turnRunning: running,
  awaiting,
  overview: session === null ? null : (workspace.overviewOf(session.name)?.state ?? null),
});
const changesRefreshMilliseconds = 30_000;
let changesFiles = $state<number | null>(null);
$effect(() => {
  const target = session?.name ?? null;
  changesFiles = null;
  if (target === null) {
    return;
  }
  let stale = false;
  const readChangesFiles = () => {
    void loadChangesSummary(target, language).then((outcome) => {
      if (!stale) {
        changesFiles = outcome.ok ? outcome.value.totals.files : null;
      }
    });
  };
  const refreshWhenVisible = () => {
    if (document.visibilityState === "visible") {
      readChangesFiles();
    }
  };
  readChangesFiles();
  const timer = setInterval(() => {
    if (document.visibilityState === "visible") {
      readChangesFiles();
    }
  }, changesRefreshMilliseconds);
  document.addEventListener("visibilitychange", refreshWhenVisible);
  return () => {
    stale = true;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", refreshWhenVisible);
  };
});
const changesLabel = $derived(
  changesFiles === null ? t("conversation.view.changes") : t("conversation.view.changesCount", { count: changesFiles }),
);
const sessionViews = $derived([
  { value: "conversation", label: t("conversation.view.conversation") },
  { value: "changes", label: changesLabel },
  { value: "checks", label: t("git.checks") },
] as const);
const composerBusy = $derived(workspace.sending || workspace.raising || workspace.stopping);
</script>

<Pane label={t("conversation.label")} {side}>
  {#snippet header()}
    {#if !sidebarOpen || sidebarOverlay}
      <IconButton glyph={PanelLeft} label={t("sessions.show")} onclick={onshowsidebar} />
    {/if}
    {#if session}
      <Crumb
        initials={session.project === "" ? undefined : projectMonogram(projectMarkOf(session.project, workspace.projects))}
        {project}
        title={taskTitle}
      />
      {#if offline}
        <Chip>{t("daemon.offlineChip")}</Chip>
      {:else}
        {@const look = sessionLook(session, headerSignals)}
        {@const chipText = t(look.short ?? look.label)}
        {@const chipTitle = look.short === undefined ? undefined : t(look.label)}
        {#if look.spin}
          <Chip tone={look.tone} icon={look.glyph} spin title={chipTitle}>{chipText}</Chip>
        {:else if awaiting}
          <Chip tone={look.tone} icon={look.glyph} title={chipTitle}>{chipText}</Chip>
        {:else}
          <Chip tone={look.tone} title={chipTitle}>{chipText}</Chip>
        {/if}
      {/if}
      {#if changesFiles !== null && changesFiles > 0}
        <Segmented
          label={t("conversation.views")}
          options={sessionViews}
          value="conversation"
          onselect={(next) => {
            if (next === "changes") {
              registry.open(reviewRoute("changes"));
            } else if (next === "checks") {
              registry.open(reviewRoute("changes", { tab: "checks" }));
            }
          }}
        />
      {/if}
      <Spacer />
      {#if thread.length > 0}
        <Segmented
          label={t("conversation.label")}
          options={[
            { value: "conversation", label: t("conversation.tab") },
            { value: "coulisses", label: t("salon.tab") },
          ]}
          value="conversation"
          onselect={(value) => {
            if (value === "coulisses") {
              registry.open(subagentsRoute(session.name));
            }
          }}
        />
      {/if}
      <FollowMenu
        {session}
        {gatewayChecks}
        onchanged={() => workspace.refresh()}
        onconfigure={() => registry.open(settingsRoute("passerelles"))}
        {registry}
      />
      <ToggleChip
        label={t("focus.label")}
        pressed={focused}
        keys={shortcutKeysOf(focusShortcut, t)}
        keyshortcuts={focusShortcut ?? undefined}
        onclick={ontogglefocus}
      >
        {t("focus.chip")}
      </ToggleChip>
      {#if focused && summary !== null}
        <Pill label={t("focus.costLabel", { cost: costText })}>
          {#if contextPercent !== null}
            <Text size="xs" tone="mu" numeric>{t("focus.contextLabel", { percent: contextPercent })}</Text>
            <Text size="xs" tone="di">·</Text>
          {/if}
          <Text size="xs" tone="mu" numeric>{costText}</Text>
        </Pill>
      {/if}
      <IconButton
        glyph={PanelRightOpen}
        label={t("surfaces.open")}
        expanded={surfaces.open}
        controls="surface-picker"
        onclick={() => surfaces.toggle()}
      />
      <IconButton glyph={SquareTerminal} label={t("follow.terminal")} onclick={copyTerminal} />
      <IconButton glyph={Ellipsis} label={t("conversation.moreActions")} onclick={onopenpalette} />
      <Separator orientation="vertical" length={18} />
      <IconButton
        glyph={PanelRight}
        label={panelOpen ? t("panel.hide") : t("panel.show")}
        active={panelOpen}
        onclick={ontogglepanel}
      />
    {/if}
  {/snippet}
  <LinkBanner {workspace} />
  {#if session}
    {#if ancestors.length > 0}
      <Column>
        <LineageBanner {ancestors} onopen={(name) => workspace.select(name)} />
      </Column>
    {/if}
    <ScrollArea label={t("conversation.label")} stickToEnd>
      {#if transcript.entries.length === 0}
        <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
      {:else}
        <Column>
          <TranscriptBlocks
            {blocks}
            agent={session.agent}
            account={session.account}
            model={selectedInfo?.model ?? ""}
            effort={effortText(selectedInfo?.effort ?? "", t)}
            liveActivity={running && !offline ? activity : null}
            daemonNow={workspace.daemonNow}
            {gatewayChecks}
          />
          <SubagentThread
            entries={thread}
            onopen={(name) => workspace.select(name)}
            onall={() => registry.open(subagentsRoute(session.name))}
          />
          {#if running && !offline && !agentStreaming}
            <Step glyph={LoaderCircle} spin>{activity}</Step>
          {/if}
          {#if pendingApproval !== null}
            {#key pendingApproval.id}
              <ApprovalCard
                {registry}
                approval={pendingApproval}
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
      <Column>
        <Card tone="warn">
          <Step glyph={Unplug} tone="warn">{t("conversation.followLost")}</Step>
        </Card>
      </Column>
    {/if}
    {#if workspace.appFollowLost && !offline}
      <Column>
        <Card tone="warn">
          <Step glyph={Unplug} tone="warn">{t("conversation.appFollowLost")}</Step>
        </Card>
      </Column>
    {/if}
    {#if workspace.newerProtocol !== null || workspace.unknownEventTypes.length > 0 || workspace.malformedEvent}
      <Column>
        {#if workspace.newerProtocol !== null}
          <Card tone="warn">
            <Step glyph={CircleAlert} tone="warn">{t("events.protocolNewer", { version: workspace.newerProtocol })}</Step>
          </Card>
        {/if}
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
    {#if terminalCopyFailed}
      <Column>
        <Card tone="err">
          <Text size="md" tone="fg">{t("follow.copyFailed")}</Text>
        </Card>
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
    <Dock centered={focused}>
      <ComposerContext {session} {subagents} contextRatio={contextRatio(workspace.infoOf(session.name))} />
      {#if queued}
        <Column width="full">
          <QueuedLine label={t("composer.queued")} text={queued.text}>
            {#snippet actions()}
              <Button variant="ghost" size="sm" onclick={() => workspace.unqueue()}>{t("composer.unqueue")}</Button>
            {/snippet}
          </QueuedLine>
        </Column>
      {/if}
      {#each pendingTexts as text, index (index)}
        <Column width="full">
          <QueuedLine label={t("composer.inQueue")} {text} />
        </Column>
      {/each}
      <Composer
        bind:value={workspace.draft}
        flush={focused}
        label={t("composer.label")}
        placeholder={archived
          ? t("composer.archived")
          : offline
            ? t("composer.offline")
            : capPaused && capKind !== null
              ? t(capComposerLabel[capKind])
              : running
                ? t("composer.queueing")
                : t("composer.placeholder")}
        sendLabel={t("composer.send")}
        disabled={archived || queued !== null}
        busy={composerBusy}
        {running}
        stopLabel={t("composer.stop")}
        onstop={() => workspace.interrupt()}
        onsubmit={(text) => workspace.send(text)}
      >
        {#snippet toolbar()}
          {#if toolbarModel !== ""}
            <Text size="xs" tone="mu">{toolbarModel}</Text>
          {/if}
        {/snippet}
        {#snippet hint()}
          <Kbd>{t("composer.escape")}</Kbd>
          {t("composer.interruptHint")}
        {/snippet}
      </Composer>
    </Dock>
  {:else}
    <EmptyState glyph={MessageSquare} title={t("conversation.pick")} description={t("conversation.pickHint")} />
    <HomeWidgets {registry} />
  {/if}
</Pane>

