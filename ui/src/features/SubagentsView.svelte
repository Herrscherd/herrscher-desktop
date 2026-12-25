<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Bell,
  Card,
  ChannelHead,
  Chip,
  CollapsibleLabel,
  Crumb,
  EmptyState,
  Hash,
  IconButton,
  MessageSquare,
  Pane,
  PanelLeft,
  ScrollArea,
  Segmented,
  Shield,
  SidePanel,
  Spacer,
  SpeakerAvatar,
  Square,
  Stack,
  Step,
  Text,
  ThreadAside,
  ThreadSplit,
  TypingLine,
  Unplug,
  X,
} from "../lib/ui";
import { agentPaints, channelRows, paintFor } from "../model/channel";
import type { ChannelDraft } from "../model/channelDraft.svelte";
import { backstageItems, type Cast, channelItems, humansOf, sessionVoice, writingNames } from "../model/channelFeed";
import { loadModels } from "../model/creation";
import { effortText } from "../model/efforts";
import { formatDollars } from "../model/format";
import { defaultAccountOf } from "../model/health";
import { launcherNameOf, principalNameOf } from "../model/launcher";
import { type ModelOption, modelLabelOf } from "../model/models";
import { contextRatio } from "../model/overview";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { SubagentsMode } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { Salon } from "../model/salon.svelte";
import { titleOf } from "../model/sessions";
import { parentChain, type SideTab, subagentIn, subagentTree } from "../model/subagents";
import type { SurfacePickerState } from "../model/surfacePicker.svelte";
import { canBeStopped, leadState, threadRows, threadState } from "../model/threads";
import { clockOfDay } from "../model/time";
import type { Workspace } from "../model/workspace.svelte";
import ChannelComposer from "./ChannelComposer.svelte";
import ChannelFeed from "./ChannelFeed.svelte";
import { typingText, voiceLetter } from "./channelVoice";
import LineageBanner from "./LineageBanner.svelte";
import LinkBanner from "./LinkBanner.svelte";
import SalonMembers from "./SalonMembers.svelte";
import SalonsColumn from "./SalonsColumn.svelte";
import SendNoticeCard from "./SendNoticeCard.svelte";
import SessionActions from "./SessionActions.svelte";
import SessionTranscript from "./SessionTranscript.svelte";
import SubagentLignee from "./SubagentLignee.svelte";
import { shortToolAccessWords, toolAccessWords } from "./status";
import ThreadStateChip from "./ThreadStateChip.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  surfaces: SurfacePickerState;
  parent: string;
  focus: string;
  mode: SubagentsMode;
  sidebarOpen: boolean;
  sidebarOverlay: boolean;
  panelOpen: boolean;
  panelOverlay: boolean;
  onshowsidebar: () => void;
  ontogglepanel: () => void;
  onopenpalette: () => void;
  onconversation: () => void;
  onfil: (parent: string, focus: string) => void;
  onlignee: (parent: string, focus: string) => void;
}

let {
  workspace,
  registry,
  surfaces,
  parent,
  focus,
  mode,
  sidebarOpen,
  sidebarOverlay,
  panelOpen,
  panelOverlay,
  onshowsidebar,
  ontogglepanel,
  onopenpalette,
  onconversation,
  onfil,
  onlignee,
}: Props = $props();

const { language, t } = useLocale();
const salon = untrack(() => new Salon());
let sideTab = $state<SideTab>("agents");
let models = $state<ModelOption[]>([]);
let actionFailure = $state("");

const parentSession = $derived(workspace.sessions.find((session) => session.name === parent) ?? null);
const parentInfo = $derived(workspace.infoOf(parent));
const brand = $derived(registry.brandMark(parentSession?.agent ?? ""));
const agents = $derived(subagentTree(workspace.sessions, parent).map((row) => row.session));
const members = $derived(parentSession === null ? agents : [parentSession, ...agents]);
const paints = $derived(agentPaints(workspace.sessions, parent));
const principalName = $derived(principalNameOf(parentSession, workspace.health.snapshot, t));
const cast = $derived<Cast>({
  parent,
  principal: principalName,
  vendor: parentSession?.agent ?? "",
  operator: workspace.person?.name ?? "",
  launchers: new Map(agents.map((agent) => [agent.name, agent.parent])),
});
const modelNames = $derived(
  new Map(
    members.map((member) => [
      member.name,
      modelLabelOf(models, member.agent, workspace.infoOf(member.name)?.model ?? ""),
    ]),
  ),
);
const threads = $derived(threadRows(workspace.sessions, parent, (name) => workspace.signalsOf(name)));
const focusSession = $derived(subagentIn(workspace.sessions, parent, focus));
const lineageShown = $derived(mode === "lignee" && focusSession !== null);
const threadShown = $derived(mode !== "salon" && focusSession !== null);
const followed = $derived(threadShown ? [focus] : members.map((member) => member.name));
const rows = $derived(channelRows(followed, salon.transcripts, salon.arrivals));
const threadItems = $derived(channelItems(rows.filter((row) => row.name === focus), cast));
const typing = $derived(writingNames(threadShown ? [focus] : [...cast.launchers.keys()], rows, (name) => salon.isWorking(name)));
const focusLauncher = $derived(launcherNameOf(parentChain(workspace.sessions, focus), workspace.health.snapshot, t));
const focusBanner = $derived.by(() => {
  const startedAt = focusSession?.usage?.startedAt ?? null;
  const access = focusSession?.toolAccess ?? null;
  return [
    startedAt === null
      ? t("subagents.banner", { name: focusLauncher })
      : t("subagents.bannerAt", { name: focusLauncher, time: clockOfDay(startedAt, language) }),
    access === null ? "" : t(toolAccessWords[access]),
  ]
    .filter((part) => part !== "")
    .join(", ");
});
const focusState = $derived(threads.find((row) => row.session.name === focus)?.state ?? "unknown");
const stopNotice = $derived(threadShown ? workspace.sendNoticeFor(focus) : null);
const focusFacts = $derived.by(() => {
  const percent = contextPercent(focus);
  const cost = focusSession?.usage?.cost ?? 0;
  return [
    { text: modelNames.get(focus) ?? "", numeric: false },
    { text: percent === null ? "" : t("composer.contextGauge", { percent }), numeric: false },
    { text: cost > 0 ? formatDollars(cost) : "", numeric: true },
  ].filter((fact) => fact.text !== "");
});
const focusTools = $derived.by(() => {
  const count = focusSession?.usage?.toolCalls ?? 0;
  const access = focusSession?.toolAccess ?? null;
  return [
    count === 0 ? "" : t(count === 1 ? "thread.tools.one" : "thread.tools.many", { count }),
    access === null ? "" : t(shortToolAccessWords[access]),
  ]
    .filter((part) => part !== "")
    .join(", ");
});
const focusFollowed = $derived(workspace.followedThreads.has(focus));
const now = $derived(workspace.daemonNow ?? workspace.now);
const linkStates = $derived(followed.map((name) => salon.links[name]));
const principalState = $derived(
  parentSession === null
    ? "unknown"
    : leadState(
        threadState(parentSession, {
          overview: workspace.overviewOf(parent)?.state ?? null,
          awaiting: workspace.approvals.some((approval) => approval.session === parent),
        }),
        threads,
      ),
);

$effect(() => {
  salon.sync(followed);
});

$effect(() => {
  if (parentSession !== null) {
    const name = parentSession.name;
    untrack(() => workspace.select(name));
  }
});

$effect(() => {
  let stale = false;
  void loadModels(language).then((listing) => {
    if (!stale && listing.ok) {
      models = listing.items;
    }
  });
  return () => {
    stale = true;
  };
});

function contextPercent(name: string): number | null {
  const ratio = contextRatio(workspace.infoOf(name));
  return ratio === null ? null : Math.round(ratio * 100);
}

function faceOf(name: string) {
  const voice = sessionVoice(name, cast);
  return { letter: voiceLetter(voice, t), fill: paintFor(paints, voice).color, mark: null };
}

onDestroy(() => salon.close());
</script>

{#snippet header()}
  {#if !sidebarOpen || sidebarOverlay}
    <IconButton glyph={PanelLeft} label={t("sessions.show")} onclick={onshowsidebar} />
  {/if}
  {#if parentSession !== null}
    <Crumb
      initials={parentSession.project === ""
        ? undefined
        : projectMonogram(projectMarkOf(parentSession.project, workspace.projects))}
      project={parentSession.project === "" ? t("session.noProject") : parentSession.project}
      title={titleOf(parentSession)}
      leaf={lineageShown
        ? { name: focus, kind: t("lineage.kind"), color: paints.get(focus)?.color, onback: onconversation }
        : undefined}
    />
    {#if lineageShown}
      <Stack direction="row" marginCss="0 0 0 var(--space-4)" minWidthCss="max-content"><ThreadStateChip state={focusState} size="md" /></Stack>
    {:else if !threadShown}
      <Stack direction="row" marginCss="0 0 0 var(--space-8)" minWidthCss="max-content"><Segmented
        label={t("conversation.label")}
        options={[
          { value: "conversation", label: t("conversation.tab") },
          { value: "coulisses", label: t("salon.tab") },
        ]}
        value="coulisses"
        onselect={(value) => {
          if (value === "conversation") {
            onconversation();
          }
        }}
      /></Stack>
    {/if}
    {#if !lineageShown && workspace.awaitingApproval(parent)}
      <Stack direction="row" marginCss="0 0 0 var(--space-4)" minWidthCss="max-content"><Chip tone="warn" icon={Shield} iconSize={11} title={t("subagents.awaiting")} spoken={t("subagents.awaiting")}><CollapsibleLabel text={t("subagents.awaiting")} collapseAt={3} /></Chip></Stack>
    {/if}
    <Spacer />
    <SessionActions
      session={parentSession}
      {workspace}
      {registry}
      {surfaces}
      {panelOpen}
      {ontogglepanel}
      {onopenpalette}
      bind:failure={actionFailure}
    />
  {/if}
{/snippet}

{#snippet notices()}
  {#if stopNotice !== null}
    <Stack paddingCss="0 var(--space-14)"><SendNoticeCard notice={stopNotice} /></Stack>
  {/if}
  {#if actionFailure !== ""}
    <Stack paddingCss="0 var(--space-14)"><Card tone="err"><Text size="md" tone="fg">{actionFailure}</Text></Card></Stack>
  {/if}
  {#if linkStates.includes("lost")}
    <Stack paddingCss="0 var(--space-14)"><Card tone="warn"><Step glyph={Unplug} tone="warn">{t("salon.lost")}</Step></Card></Stack>
  {:else if linkStates.includes("reconnecting")}
    <Stack paddingCss="0 var(--space-14)"><Text size="xs" tone="warn">{t("salon.reconnecting")}</Text></Stack>
  {/if}
{/snippet}

{#snippet threadMessages()}
  {#if threadItems.length === 0}
    <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
  {/if}
  <ChannelFeed items={threadItems} {cast} {paints} models={modelNames} approvals={workspace.approvals} {brand} {now} />
  {#if typing.length > 0}
    <TypingLine dense text={typingText(typing, t)} />
  {/if}
{/snippet}

{#snippet channelComposer(
  channel: string,
  fallback: string,
  draft: ChannelDraft,
  disabled: boolean,
  escalatesToPrincipal = false,
)}
  {#key draft}
    <ChannelComposer
      {draft}
      {channel}
      {cast}
      {fallback}
      {escalatesToPrincipal}
      {disabled}
      ondeliver={(text, recipients) => workspace.sendToChannel(draft, text, recipients)}
      onresend={(undelivered) => workspace.resend(draft, undelivered)}
      ongiveup={(undelivered) => workspace.giveUp(draft, undelivered)}
    />
  {/key}
{/snippet}

{#snippet threadComposer(escalatesToPrincipal: boolean)}
  {@render notices()}
  {@render channelComposer(
    `#${focus}`,
    focus,
    workspace.channelDraft(parent, focus),
    !workspace.online || focusSession?.status === "archived",
    escalatesToPrincipal,
  )}
{/snippet}

<Stack direction="column" grow relative gapCss="normal" fid={threadShown ? "sous-agents-fil" : "sous-agents-salon"}>
  <Pane label={t("subagents.label")} fid="sous-agents-top" {header}>
    <LinkBanner {workspace} />
    <Stack direction="row" grow gapCss="0">
      {#if lineageShown && focusSession !== null && parentSession !== null}
        <Stack direction="column" grow gapCss="normal">
          <ScrollArea label={focus} fid="conversation" stickToEnd>
            <Stack direction="column" gapCss="normal" maxWidthCss="var(--size-760)" paddingCss="0 var(--space-24)">
              <LineageBanner
                name={focus}
                launcher={focusLauncher}
                title={titleOf(parentSession)}
                access={focusSession.toolAccess}
                color={paints.get(focus)?.color}
                onopen={onconversation}
              />
              {@render threadMessages()}
            </Stack>
          </ScrollArea>
          <Stack direction="column" gapCss="normal" maxWidthCss="var(--size-760)" paddingCss="0 var(--space-10)">
            {@render threadComposer(true)}
          </Stack>
        </Stack>
        {#if panelOpen}
          <SidePanel label={t("subagents.lineage")} overlay={panelOverlay} flush>
            {#snippet header()}
              <Segmented
                label={t("subagents.lineage")}
                options={[
                  { value: "context", label: t("subagents.side.context") },
                  { value: "git", label: t("subagents.detail.git") },
                  { value: "agents", label: t("subagents.side.agents") },
                ]}
                value={sideTab}
                onselect={(value) => (sideTab = value)}
              />
              <Spacer />
              <IconButton glyph={X} size="sm" glyphSize={14} label={t("subagents.side.close")} onclick={ontogglepanel} />
            {/snippet}
            <SubagentLignee
              root={parentSession}
              rootState={principalState}
              rows={threads}
              session={focusSession}
              state={focusState}
              stopping={workspace.isInterrupting(focus)}
              launcher={focusLauncher}
              info={workspace.infoOf(focus)}
              models={modelNames}
              {now}
              {brand}
              {faceOf}
              tab={sideTab}
              onroot={onconversation}
              onthread={(name) => onlignee(parent, name)}
              onstop={() => void workspace.interrupt(focus)}
            />
          </SidePanel>
        {/if}
      {:else if threadShown && focusSession !== null}
        <ThreadSplit>
          {#snippet conversation()}
            {#if parentSession !== null}
              <SessionTranscript
                {workspace}
                {registry}
                session={parentSession}
                account={parentSession.account !== ""
                  ? parentSession.account
                  : defaultAccountOf(workspace.health.snapshot, parentSession.agent)}
                model={modelNames.get(parent) ?? ""}
                effort={effortText(parentInfo?.effort ?? "", t)}
                asThreads
                onthread={(name) => onfil(parent, name)}
              />
            {/if}
          {/snippet}
          {#snippet thread()}
            <ThreadAside
              glyph={Hash}
              color={paints.get(focus)?.color}
              title={focus}
              subtitle={focusBanner}
              openLabel={t("subagents.openLineage", { name: focus })}
              onopen={() => onlignee(parent, focus)}
            >
              {#snippet actions()}
                <ThreadStateChip state={focusState} />
                <IconButton
                  glyph={Bell}
                  size="sm"
                  glyphSize={14}
                  label={focusFollowed ? t("thread.unfollow") : t("thread.follow")}
                  active={focusFollowed}
                  onclick={() => workspace.toggleFollowedThread(focus)}
                />
                {#if canBeStopped(focusState)}
                  <IconButton glyph={Square} size="sm" label={t("lineage.stopLabel")} disabled={workspace.isInterrupting(focus)} onclick={() => void workspace.interrupt(focus)} />
                {/if}
                <IconButton glyph={X} size="sm" glyphSize={14} label={t("subagents.closeThread")} onclick={onconversation} />
              {/snippet}
              {#snippet facts()}
                {@const face = faceOf(focus)}
                <SpeakerAvatar letter={face.letter} fill={face.fill} size={16} />
                {#each focusFacts as fact, index (index)}
                  {#if index > 0}<Text size="caption" tone="di">·</Text>{/if}
                  <Text size="caption" tone={index === 0 ? "mu" : "di"} numeric={fact.numeric}>{fact.text}</Text>
                {/each}
                <Spacer />
                {#if focusTools !== ""}<Text size="caption" tone="di">{focusTools}</Text>{/if}
              {/snippet}
              <ScrollArea label={focus} stickToEnd>
                <Stack direction="column" gapCss="normal" paddingCss="var(--space-4) var(--space-14) 0">
                  {@render threadMessages()}
                </Stack>
              </ScrollArea>
              {@render threadComposer(false)}
            </ThreadAside>
          {/snippet}
        </ThreadSplit>
      {:else}
        <SalonsColumn
          rows={threads}
          previous={parentSession?.previousAgents ?? []}
          now={now}
          {onconversation}
          onthread={(name) => onfil(parent, name)}
        />
        <Stack direction="column" grow gapCss="normal">
          <ScrollArea label={t("salon.tab")} stickToEnd>
            <Stack direction="column" gapCss="normal" paddingCss="0 var(--space-24)">
              <ChannelHead
                glyph={Hash}
                title={t("salon.channel")}
                description={t("salon.description", {
                  name: cast.principal,
                  title: parentSession === null ? parent : titleOf(parentSession),
                })}
              />
              {#if agents.length === 0}
                <EmptyState glyph={MessageSquare} title={t("subagents.empty")} />
              {/if}
              <ChannelFeed
                items={backstageItems(rows, cast)}
                {cast}
                {paints}
                models={modelNames}
                approvals={workspace.approvals}
                {brand}
                {now}
                dated
              />
              {#if typing.length > 0}
                <TypingLine faces={typing.slice(0, 2).map(faceOf)} text={typingText(typing, t)} />
              {/if}
            </Stack>
          </ScrollArea>
          {@render notices()}
          {@render channelComposer(
            t("salon.channel"),
            parent,
            workspace.channelDraft(parent),
            !workspace.online || parentSession?.status === "archived",
          )}
        </Stack>
        {#if panelOpen}
          <SalonMembers
            principal={cast.principal}
            principalModel={modelNames.get(parent) ?? ""}
            {principalState}
            {brand}
            rows={threads}
            models={modelNames}
            {contextPercent}
            humans={humansOf(rows, cast)}
            gateways={parentSession?.gateways ?? []}
            gatewayChecks={workspace.gatewayChecks}
          />
        {/if}
      {/if}
    </Stack>
  </Pane>
</Stack>
