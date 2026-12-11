<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Badge,
  Button,
  Card,
  ChevronRight,
  Chip,
  CircleAlert,
  Column,
  Composer,
  DashedNote,
  Dock,
  EmptyState,
  Icon,
  IconButton,
  Kbd,
  LoaderCircle,
  MessageSquare,
  Pane,
  PanelLeft,
  PanelRight,
  Pill,
  QueuedLine,
  ScrollArea,
  Spacer,
  Step,
  Text,
  ToggleChip,
  Unplug,
} from "../lib/ui";
import { capKindOf, spendOf } from "../model/cap";
import { isTurnRunning, turnElapsed } from "../model/events";
import {
  focusShortcutKeys,
  focusSummary,
  shortcutModifier,
  shortcutModifierKeys,
} from "../model/focus";
import { formatDollars } from "../model/format";
import { contextRatio } from "../model/overview";
import { queuedTexts } from "../model/queue";
import { initials } from "../model/sessions";
import { parentChain, subagentsOf, subagentThread } from "../model/subagents";
import { clockReading } from "../model/time";
import { groupTranscript } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import AgentTurn from "./AgentTurn.svelte";
import ApprovalCard from "./ApprovalCard.svelte";
import CapCard from "./CapCard.svelte";
import ComposerContext from "./ComposerContext.svelte";
import FollowMenu from "./FollowMenu.svelte";
import LineageBanner from "./LineageBanner.svelte";
import LinkBanner from "./LinkBanner.svelte";
import SubagentThread from "./SubagentThread.svelte";
import { capComposerLabel, sessionLook } from "./status";
import UserTurn from "./UserTurn.svelte";

interface Props {
  workspace: Workspace;
  sidebarOpen: boolean;
  panelOpen: boolean;
  focused: boolean;
  sidebarOverlay: boolean;
  onshowsidebar: () => void;
  ontogglepanel: () => void;
  ontogglefocus: () => void;
}

let {
  workspace,
  sidebarOpen,
  panelOpen,
  focused,
  sidebarOverlay,
  onshowsidebar,
  ontogglepanel,
  ontogglefocus,
}: Props = $props();

const { language, t } = useLocale();
const session = $derived(workspace.selected);
const selectedInfo = $derived(session ? workspace.infoOf(session.name) : null);
const summary = $derived(session === null ? null : focusSummary(session));
const modifier = shortcutModifier(globalThis.navigator?.platform ?? "");
const costText = $derived(summary === null ? "" : formatDollars(language, summary.cost));
const contextPercent = $derived.by(() => {
  const ratio = contextRatio(selectedInfo ?? null);
  return ratio === null ? null : Math.round(ratio * 100);
});
const toolbarModel = $derived(
  [selectedInfo?.model ?? "", selectedInfo?.effort ?? ""].filter((part) => part !== "").join(", "),
);
const transcript = $derived(workspace.transcript);
const blocks = $derived(groupTranscript(transcript.entries));
const running = $derived(isTurnRunning(transcript));
const project = $derived(session ? (session.project === "" ? t("session.noProject") : session.project) : "");
const archived = $derived(session?.status === "archived");
const subagents = $derived(session ? subagentsOf(workspace.sessions, session.name) : []);
const ancestors = $derived(session ? parentChain(workspace.sessions, session.name) : []);
const thread = $derived(session ? subagentThread(workspace.sessions, session.name, workspace.now) : []);
const offline = $derived(!workspace.online);
const queued = $derived(
  workspace.queued !== null && workspace.queued.session === session?.name ? workspace.queued : null,
);
const pendingTexts = $derived(session ? queuedTexts(workspace.pending, session.name) : []);
const activity = $derived(transcript.activity === "" ? t("conversation.working") : transcript.activity);
const turnMilliseconds = $derived(offline ? null : turnElapsed(transcript, workspace.now));
const turnClock = $derived(turnMilliseconds === null ? null : clockReading(turnMilliseconds));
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
const composerBusy = $derived(workspace.sending || workspace.raising || workspace.stopping);
</script>

<Pane label={t("conversation.label")}>
  {#snippet header()}
    {#if !sidebarOpen || sidebarOverlay}
      <IconButton glyph={PanelLeft} label={t("sessions.show")} onclick={onshowsidebar} />
    {/if}
    {#if session}
      <Badge text={initials(project)} />
      <Text tone="mu" truncate>{project}</Text>
      <Icon glyph={ChevronRight} size={14} tone="di" />
      <Text tone="fg" weight={500} truncate>{session.task === "" ? session.name : session.task}</Text>
      {#if offline}
        <Chip>{t("daemon.offlineChip")}</Chip>
      {:else if turnClock !== null && !awaiting}
        <Chip tone="info" icon={LoaderCircle} spin
          >{t("turn.running", { minutes: turnClock.minutes, seconds: turnClock.seconds })}</Chip
        >
      {:else}
        {@const look = sessionLook(session, headerSignals)}
        {#if look.spin}
          <Chip tone={look.tone} icon={look.glyph} spin>{t(look.label)}</Chip>
        {:else if awaiting}
          <Chip tone={look.tone} icon={look.glyph}>{t(look.label)}</Chip>
        {:else}
          <Chip tone={look.tone}>{t(look.label)}</Chip>
        {/if}
      {/if}
      <Spacer />
      <FollowMenu {session} />
      <ToggleChip
        label={t("focus.label")}
        pressed={focused}
        keys={[t(shortcutModifierKeys[modifier]), t("focus.shortcutKey")]}
        keyshortcuts={focusShortcutKeys(modifier)}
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
        <LineageBanner {session} {ancestors} onopen={(name) => workspace.select(name)} />
      </Column>
    {/if}
    <ScrollArea label={t("conversation.label")} stickToEnd>
      {#if transcript.entries.length === 0}
        <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
      {:else}
        <Column>
          {#each blocks as block, index (block.key)}
            {#if block.kind === "user"}
              <UserTurn text={block.entry.text} />
            {:else}
              <AgentTurn
                agent={session.agent}
                model={selectedInfo?.model ?? ""}
                effort={selectedInfo?.effort ?? ""}
                items={block.items}
                live={running && !offline && index === blocks.length - 1 ? activity : null}
                now={workspace.now}
              />
            {/if}
          {/each}
          <SubagentThread entries={thread} onopen={(name) => workspace.select(name)} />
          {#if running && !offline && !agentStreaming}
            <Step glyph={LoaderCircle} spin>{activity}</Step>
          {/if}
          {#if pendingApproval !== null}
            {#key pendingApproval.id}
              <ApprovalCard
                approval={pendingApproval}
                risk={workspace.approvalRisk(pendingApproval)}
                expiresAt={workspace.approvalExpiry(pendingApproval)}
                now={workspace.now}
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
    {#if workspace.visibleSendNotice}
      <Column>
        <Card tone="err">
          <Text size="md" weight={500} tone="fg">{t("composer.refused")}</Text>
          <Text size="md" tone="mu">
            {workspace.visibleSendNotice.kind === "refused"
              ? workspace.visibleSendNotice.reason
              : t(`failure.${workspace.visibleSendNotice.failure.code}`)}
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
          <QueuedLine label={t("composer.inQueue")} {text}>
            {#snippet actions()}
              <Button variant="ghost" size="sm" disabled>{t("composer.edit")}</Button>
              <Button variant="ghost" size="sm" disabled>{t("composer.sendNow")}</Button>
            {/snippet}
          </QueuedLine>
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
  {/if}
</Pane>

