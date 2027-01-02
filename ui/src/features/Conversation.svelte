<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Card,
  Chip,
  CircleCheck,
  Column,
  Crumb,
  EmptyState,
  Eye,
  FileDiff,
  IconButton,
  type MenuAction,
  MessageSquare,
  Pane,
  PanelLeft,
  Pill,
  Shield,
  Spacer,
  Square,
  Stack,
  Text,
  ToggleChip,
  UsersGlyph,
  WifiOff,
} from "../lib/ui";
import { shortcutKeysOf, shortcutOf } from "../model/commandShortcuts";
import { effortText } from "../model/efforts";
import { isTurnRunning } from "../model/events";
import { focusSummary } from "../model/focus";
import { formatDollars } from "../model/format";
import { accountInUse } from "../model/health";
import { modelOptions } from "../model/modelOptions.svelte";
import { modelLabelOf } from "../model/models";
import { contextRatio } from "../model/overview";
import { projectMarkOf, projectMonogram } from "../model/projects";
import { reviewRoute, subagentsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { SessionSurfacesState } from "../model/sessionSurfacesState.svelte";
import { titleOf } from "../model/sessions";
import { subagentsOf } from "../model/subagents";
import type { SurfaceId } from "../model/surfaceMenu";
import { runningForText } from "../model/turnClock";
import type { Workspace } from "../model/workspace.svelte";
import AwaitingChip from "./AwaitingChip.svelte";
import HomeWidgets from "./HomeWidgets.svelte";
import LinkBanner from "./LinkBanner.svelte";
import SessionActions from "./SessionActions.svelte";
import SessionTranscript from "./SessionTranscript.svelte";
import { sessionLook } from "./status";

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
  surfaces: SessionSurfacesState;
  onsurface: (surface: SurfaceId, whole: boolean) => void;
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
  onsurface,
  side,
}: Props = $props();

let actionFailure = $state("");

const { language, t } = useLocale();
const models = modelOptions(language, () => workspace.online);

const session = $derived(workspace.selected);
const selectedInfo = $derived(session ? workspace.infoOf(session.name) : null);
const summary = $derived(session === null ? null : focusSummary(session));
const focusShortcut = $derived(shortcutOf("focus", globalThis.navigator?.platform ?? "", registry.shortcuts));
const costText = $derived(summary === null ? "" : formatDollars(summary.cost));
const contextPercent = $derived.by(() => {
  const ratio = contextRatio(selectedInfo ?? null);
  return ratio === null ? null : Math.round(ratio * 100);
});
const running = $derived(isTurnRunning(workspace.transcript));
const project = $derived(session ? (session.project === "" ? t("session.noProject") : session.project) : "");
const taskTitle = $derived(session === null ? "" : titleOf(session));
const hasAgents = $derived(session !== null && subagentsOf(workspace.sessions, session.name).length > 0);
const offline = $derived(!workspace.online);
const awaitingLink = $derived(offline ? t("daemon.awaitingLink") : undefined);
const awaiting = $derived(session !== null && workspace.signalsOf(session.name).awaiting);
const headerSignals = $derived({
  turnRunning: running,
  awaiting,
  overview: session === null ? null : (workspace.overviewOf(session.name)?.state ?? null),
});
const account = $derived(
  session === null ? "" : accountInUse(workspace.health.snapshot, session),
);
const pendingApproval = $derived(session === null ? null : workspace.approvalFor(session.name));
const menuEntries = $derived.by<MenuAction[]>(() => {
  if (session === null) {
    return [];
  }
  const { name } = session;
  const entries: MenuAction[] = [
    { label: t("conversation.view.changes"), glyph: FileDiff, onselect: () => registry.open(reviewRoute("changes")) },
    { label: t("git.checks"), glyph: CircleCheck, onselect: () => registry.open(reviewRoute("changes", { tab: "checks" })) },
  ];
  if (hasAgents) {
    entries.push({ label: t("salon.tab"), glyph: UsersGlyph, onselect: () => registry.open(subagentsRoute(name)) });
  }
  if (!focused) {
    entries.push({ label: t("focus.label"), glyph: Eye, keys: shortcutKeysOf(focusShortcut, t), onselect: ontogglefocus });
  }
  if (pendingApproval !== null) {
    entries.push({
      label: t("approval.allowSession"),
      glyph: Shield,
      disabled: workspace.answeringApproval !== null,
      blocked: awaitingLink,
      onselect: () => void workspace.answerApproval(pendingApproval, "session"),
    });
  }
  if (running) {
    entries.push({ label: t("composer.stop"), glyph: Square, blocked: awaitingLink, onselect: () => void workspace.interrupt() });
  }
  return entries;
});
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
        <Stack direction="row" marginCss="0 0 0 var(--space-4)" minWidthCss="max-content">
          <Chip icon={WifiOff} iconSize={11}>{t("daemon.offlineChip")}</Chip>
        </Stack>
      {:else if awaiting}
        <AwaitingChip />
      {:else}
        {@const look = sessionLook(session, headerSignals)}
        {@const chipText = (look.spin ? runningForText(session, workspace.daemonNow, t) : null) ?? t(look.short ?? look.label)}
        {@const chipTitle = look.short === undefined ? undefined : t(look.label)}
        <Stack direction="row" marginCss="0 0 0 var(--space-4)" minWidthCss="max-content">
          {#if look.spin}
            <Chip tone={look.tone} icon={look.glyph} iconSize={11} spin title={chipTitle}>{chipText}</Chip>
          {:else}
            <Chip tone={look.tone} title={chipTitle}>{chipText}</Chip>
          {/if}
        </Stack>
      {/if}
      <Spacer />
      <SessionActions
        {session}
        {workspace}
        {registry}
        {surfaces}
        {onsurface}
        {panelOpen}
        {ontogglepanel}
        {onopenpalette}
        entries={menuEntries}
        bind:failure={actionFailure}
      >
        {#if focused}
          <ToggleChip
            label={t("focus.label")}
            pressed
            keys={shortcutKeysOf(focusShortcut, t)}
            keyshortcuts={focusShortcut ?? undefined}
            onclick={ontogglefocus}
          >
            {t("focus.chip")}
          </ToggleChip>
        {/if}
        {#if focused && summary !== null}
          <Pill label={t("focus.costLabel", { cost: costText })}>
            {#if contextPercent !== null}
              <Text size="xs" tone="mu" numeric>{t("focus.contextLabel", { percent: contextPercent })}</Text>
              <Text size="xs" tone="di">·</Text>
            {/if}
            <Text size="xs" tone="mu" numeric>{costText}</Text>
          </Pill>
        {/if}
      </SessionActions>
    {/if}
  {/snippet}
  {#snippet band()}
    <LinkBanner {workspace} />
  {/snippet}
  {#if session}
    {#snippet notices()}
      {#if actionFailure !== ""}
        <Column>
          <Card tone="err">
            <Text size="md" tone="fg">{actionFailure}</Text>
          </Card>
        </Column>
      {/if}
    {/snippet}
    <SessionTranscript
      {workspace}
      {registry}
      {session}
      {account}
      model={modelLabelOf(models.items, session.agent, selectedInfo?.model ?? "")}
      effort={effortText(selectedInfo?.effort ?? "", t)}
      onthread={(name) => registry.open(subagentsRoute(session.name, name, "fil"))}
      {notices}
    />
  {:else}
    <EmptyState glyph={MessageSquare} title={t("conversation.pick")} description={t("conversation.pickHint")} />
    <HomeWidgets {registry} />
  {/if}
</Pane>

