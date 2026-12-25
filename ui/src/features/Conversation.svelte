<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Card,
  Chip,
  Column,
  Crumb,
  EmptyState,
  IconButton,
  MessageSquare,
  Pane,
  PanelLeft,
  Pill,
  Segmented,
  Spacer,
  Text,
  ToggleChip,
} from "../lib/ui";
import { shortcutKeysOf, shortcutOf } from "../model/commandShortcuts";
import { effortText } from "../model/efforts";
import { isTurnRunning } from "../model/events";
import { focusSummary } from "../model/focus";
import { formatDollars } from "../model/format";
import { contextRatio } from "../model/overview";
import { projectMarkOf, projectMonogram } from "../model/projects";
import { reviewRoute, subagentsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { loadChangesSummary } from "../model/review";
import { titleOf } from "../model/sessions";
import { subagentsOf } from "../model/subagents";
import type { SurfacePickerState } from "../model/surfacePicker.svelte";
import type { Workspace } from "../model/workspace.svelte";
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

const { language, t } = useLocale();

const session = $derived(workspace.selected);
const selectedInfo = $derived(session ? workspace.infoOf(session.name) : null);
const summary = $derived(session === null ? null : focusSummary(session));
const focusShortcut = $derived(shortcutOf("focus", globalThis.navigator?.platform ?? "", registry.shortcuts));
const costText = $derived(summary === null ? "" : formatDollars(language, summary.cost));
const contextPercent = $derived.by(() => {
  const ratio = contextRatio(selectedInfo ?? null);
  return ratio === null ? null : Math.round(ratio * 100);
});
const running = $derived(isTurnRunning(workspace.transcript));
const project = $derived(session ? (session.project === "" ? t("session.noProject") : session.project) : "");
const taskTitle = $derived(session === null ? "" : titleOf(session));
const hasAgents = $derived(session !== null && subagentsOf(workspace.sessions, session.name).length > 0);
const offline = $derived(!workspace.online);
const awaiting = $derived(session !== null && workspace.awaitingApproval(session.name));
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
      {#if hasAgents}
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
      <SessionActions
        {session}
        {workspace}
        {registry}
        {surfaces}
        {panelOpen}
        {ontogglepanel}
        {onopenpalette}
        bind:copyFailed={terminalCopyFailed}
      >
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
      </SessionActions>
    {/if}
  {/snippet}
  <LinkBanner {workspace} />
  {#if session}
    {#snippet notices()}
      {#if terminalCopyFailed}
        <Column>
          <Card tone="err">
            <Text size="md" tone="fg">{t("follow.copyFailed")}</Text>
          </Card>
        </Column>
      {/if}
    {/snippet}
    <SessionTranscript
      {workspace}
      {registry}
      {session}
      account={session.account}
      model={selectedInfo?.model ?? ""}
      effort={effortText(selectedInfo?.effort ?? "", t)}
      placeholder={t("composer.placeholder")}
      onthread={(name) => registry.open(subagentsRoute(session.name, name, "fil"))}
      {notices}
    />
  {:else}
    <EmptyState glyph={MessageSquare} title={t("conversation.pick")} description={t("conversation.pickHint")} />
    <HomeWidgets {registry} />
  {/if}
</Pane>

