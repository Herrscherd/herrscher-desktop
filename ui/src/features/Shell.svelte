<script lang="ts">
import { onMount, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Frame, Pane, ShellColumn, useLayer } from "../lib/ui";
import { type ActionId, isScreenAction, type ShellActionId, shortcutActions } from "../model/actions";
import { builtinShortcutTargets, commandForPress, isBuiltinShortcutId } from "../model/commandShortcuts";
import { ignoreConsumed } from "../model/consumedKeys";
import {
  firstRunStorage,
  hasSeenFirstRun,
  markFirstRunSeen,
  shouldOpenFirstRun,
} from "../model/firstRun";
import { fixtureOverlay } from "../model/fixtureOverlay";
import {
  afterFocusToggle,
  afterListRequest,
  afterPanelRequest,
  type FocusState,
  focusStorage,
  readFocusFlag,
  visiblePanes,
  writeFocusFlag,
} from "../model/focus";
import { gallerySourceOf } from "../model/galleryArgv";
import { sessionBadge } from "../model/groups";
import { collapsesSidebar, overlaysPanel } from "../model/layout";
import { nameSetStorage, pinnedStorageKey, readNames } from "../model/nameSets";
import { NavigationHistory, type Place } from "../model/navigation.svelte";
import { appSessionDraft, type SessionForm } from "../model/newSession";
import type { PaletteChoice } from "../model/palette";
import { paletteShortcutStep } from "../model/paletteShortcut";
import { railSignals } from "../model/railSignals";
import { agentTabOf, nativeRoute, reviewRoute, reviewScopeOf, reviewTabOf, sessionsRoute, settingsRoute, subagentsModeOf, subagentsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { ScreenActions } from "../model/screenActions.svelte";
import { SessionSurfacesState } from "../model/sessionSurfacesState.svelte";
import { isPanelSurface, type PanelSurface } from "../model/surfaceLayout";
import type { SurfaceId } from "../model/surfaceMenu";
import { SurfacePickerState } from "../model/surfacePicker.svelte";
import type { Workspace } from "../model/workspace.svelte";
import AgentsView from "./AgentsView.svelte";
import AppRail from "./AppRail.svelte";
import CommandPalette from "./CommandPalette.svelte";
import Connecting from "./Connecting.svelte";
import Conversation from "./Conversation.svelte";
import FirstRun from "./FirstRun.svelte";
import FleetView from "./FleetView.svelte";
import GalleryView from "./gallery/GalleryView.svelte";
import NewSession from "./NewSession.svelte";
import Offline from "./Offline.svelte";
import PluginView from "./PluginView.svelte";
import ReviewScreen from "./ReviewScreen.svelte";
import SessionList from "./SessionList.svelte";
import SessionPanel from "./SessionPanel.svelte";
import SessionSurfacesPanel from "./SessionSurfacesPanel.svelte";
import SettingsView from "./SettingsView.svelte";
import StatusItems from "./StatusItems.svelte";
import SubagentsView from "./SubagentsView.svelte";
import { afterEscape } from "./settingsNav";
import ToastStack from "./ToastStack.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
}

let { workspace, registry }: Props = $props();

const { t, label } = useLocale();
let layout = $state<FocusState>({
  focused: readFocusFlag(focusStorage()),
  sidebarOpen: true,
  panelOpen: true,
});
let newSessionOpen = $state(fixtureOverlay()?.newSession ?? false);
let newSessionForm = $state.raw<SessionForm>({});
let firstRunChecked = false;
let paletteOpen = $state(fixtureOverlay()?.palette !== undefined);
const shownNotifications = fixtureOverlay()?.notifications;
let sessionSearch = $state<HTMLInputElement | null>(null);
let pinned = $state<ReadonlySet<string>>(readNames(nameSetStorage(), pinnedStorageKey));
let viewportWidth = $state(window.innerWidth);
const platform = globalThis.navigator?.platform ?? "";
const firstRunOpen = $derived(registry.isRouteActive(nativeRoute("firstRun")));
const firstRunShown = $derived(firstRunOpen && workspace.everOnline);
const fleetOpen = $derived(registry.isRouteActive(nativeRoute("fleet")));
const agentsOpen = $derived(registry.isRouteActive(nativeRoute("agents")));
const reviewOpen = $derived(registry.isRouteActive(nativeRoute("review")));
const reviewersPanel = $derived(reviewScopeOf(registry.route) === "revue");
const reviewTab = $derived(reviewTabOf(registry.route));
const settingsOpen = $derived(registry.isRouteActive(nativeRoute("settings")));
const picker = new SurfacePickerState();
const surfaces = new SessionSurfacesState();
const shownSurfaces = fixtureOverlay()?.surfacePanel;
for (const surface of shownSurfaces?.opened ?? []) {
  surfaces.show(shownSurfaces?.session ?? "", surface);
}
surfaces.menuOpen = fixtureOverlay()?.surfaceMenu ?? false;
const screenActions = new ScreenActions();
const subagentsScreen = $derived(
  registry.route.source === "native" && registry.route.view === "subagents"
    ? {
        parent: registry.route.params.parent ?? "",
        focus: registry.route.params.focus ?? "",
        mode: subagentsModeOf(registry.route.params.mode),
      }
    : null,
);
const listSelection = $derived.by(() => {
  if (fleetOpen) {
    return { session: null, thread: null };
  }
  if (subagentsScreen === null) {
    return { session: newSessionOpen ? null : workspace.selectedName, thread: null };
  }
  const { parent, focus, mode } = subagentsScreen;
  return mode === "lignee" ? { session: focus, thread: focus } : { session: parent, thread: focus === "" ? null : focus };
});
const history = new NavigationHistory(fixtureOverlay()?.visited);
let settingsNavOpen = $state(false);

if (shownNotifications !== undefined) {
  untrack(() => {
    workspace.readKeys = new Set(shownNotifications.read);
    workspace.drawerOpen = true;
  });
}

$effect(() => {
  const place = { route: registry.route, session: workspace.selectedName };
  untrack(() => history.visit(place));
});

function goTo(place: Place | null) {
  if (place === null) {
    return;
  }
  registry.open(place.route);
  if (place.session !== null) {
    workspace.select(place.session);
  }
}

$effect(() => {
  if (!settingsOpen) {
    settingsNavOpen = false;
  }
});
const pluginRoute = $derived(registry.route.source === "plugin" ? registry.route : null);
const pluginText = $derived(pluginRoute === null ? null : registry.viewText(pluginRoute.view));
const pluginScreen = $derived(pluginRoute === null ? null : registry.viewScreen(pluginRoute.view));
const pluginTitle = $derived(
  pluginRoute === null ? "" : pluginText === null ? pluginRoute.view : label(pluginText),
);
const gallerySource = $derived(gallerySourceOf(pluginScreen?.root ?? null));
const shortcutTargets = $derived(builtinShortcutTargets(platform, registry.shortcuts));
const hasSelection = $derived(workspace.selected !== null);
const surfaceSession = $derived(subagentsScreen === null ? workspace.selectedName : subagentsScreen.parent);
const surfaceMenuReachable = $derived(
  surfaceSession !== null &&
    workspace.sessions.some((session) => session.name === surfaceSession) &&
    !paletteOpen &&
    (subagentsScreen !== null || (registry.isRouteActive(sessionsRoute) && !newSessionOpen)),
);
const signals = $derived(railSignals(workspace.sessions, workspace.approvals));
const panes = $derived(visiblePanes({ ...layout, hasSelection }));
const sidebarOverlay = $derived(collapsesSidebar(viewportWidth));
const panelOverlay = $derived(overlaysPanel(viewportWidth));

function apply(next: FocusState) {
  if (next.focused !== layout.focused) {
    writeFocusFlag(focusStorage(), next.focused);
  }
  layout = next;
}

function hideSidebar() {
  layout = { ...layout, sidebarOpen: false };
}

function hidePanel() {
  layout = { ...layout, panelOpen: false };
}

function isComposerEntry(target: EventTarget | null): boolean {
  return target instanceof HTMLTextAreaElement;
}

function dismissOverlay(event: KeyboardEvent, hide: () => void): boolean {
  if (firstRunOpen || isComposerEntry(event.target)) {
    return false;
  }
  hide();
  return true;
}

$effect.pre(() => {
  if (sidebarOverlay) {
    untrack(hideSidebar);
  }
});

$effect.pre(() => {
  if (panelOverlay) {
    untrack(hidePanel);
  }
});

useLayer(() => sidebarOverlay && panes.list, { dismiss: (event) => dismissOverlay(event, hideSidebar) });
useLayer(() => panelOverlay && panes.panel, { dismiss: (event) => dismissOverlay(event, hidePanel) });

function closeSettingsOnEscape(): boolean {
  const outcome = afterEscape(settingsNavOpen);
  settingsNavOpen = outcome.navOpen;
  if (outcome.leaveSettings) {
    registry.open(sessionsRoute);
  }
  return true;
}

useLayer(() => settingsOpen, { dismiss: closeSettingsOnEscape });

function closeFirstRun() {
  markFirstRunSeen(firstRunStorage());
  registry.open(sessionsRoute);
}

function openNewSession() {
  registry.open(sessionsRoute);
  newSessionOpen = true;
}

function openNewSessionFromFirstRun() {
  markFirstRunSeen(firstRunStorage());
  openNewSession();
}

function openSettingsFromFirstRun(section: "passerelles" | "forges") {
  markFirstRunSeen(firstRunStorage());
  registry.open(settingsRoute(section));
}

async function createAppSession() {
  const prompt = t("surfaces.createAppPrompt");
  const draft = appSessionDraft(prompt, workspace.selected?.project ?? "", workspace.sessions);
  if (draft !== null && (await workspace.createSession(draft)).kind === "created") {
    return;
  }
  newSessionForm = { prompt };
  newSessionOpen = true;
}

async function createSortSession(agent: string, prompt: string) {
  const draft = appSessionDraft(prompt, workspace.selected?.project ?? "", workspace.sessions);
  const created = draft !== null && (await workspace.createSession({ ...draft, agent })).kind === "created";
  registry.open(sessionsRoute);
  if (!created) {
    newSessionForm = { agent, prompt };
    newSessionOpen = true;
  }
}

$effect(() => {
  if (!firstRunChecked && workspace.online) {
    firstRunChecked = true;
    if (shouldOpenFirstRun(true, hasSeenFirstRun(firstRunStorage()))) {
      registry.open(nativeRoute("firstRun"));
      paletteOpen = false;
    }
  }
});

$effect(() => {
  if (workspace.online && !registry.loaded) {
    void registry.load();
  }
});

const actionHandlers = {
  newSession: openNewSession,
  reconnect: () => {
    void workspace.reconnect();
  },
  toggleFocus: () => {
    apply(afterFocusToggle(layout, hasSelection));
  },
  togglePanel: () => {
    apply(afterPanelRequest(layout, hasSelection));
  },
  openSurface: () => {
    if (surfaceMenuReachable) {
      surfaces.menuOpen = true;
    }
  },
  palette: () => {
    surfaces.menuOpen = false;
    paletteOpen = !paletteOpen;
  },
  zoomIn: () => {
    void registry.changeZoom("in");
  },
  zoomOut: () => {
    void registry.changeZoom("out");
  },
  zoomReset: () => {
    void registry.changeZoom("reset");
  },
} satisfies Record<ShellActionId, () => void>;

function runAction(action: ActionId) {
  if (isScreenAction(action)) {
    screenActions.run(action);
    return;
  }
  actionHandlers[action]();
}

function openDraft(form: SessionForm) {
  newSessionForm = form;
  openNewSession();
}

function showPanel(session: string, surface: PanelSurface, whole: boolean) {
  registry.open(sessionsRoute);
  surfaces.show(session, surface, whole);
  apply({ ...layout, focused: false, panelOpen: true });
}

function showTerminal(session: string) {
  workspace.select(session);
  showPanel(session, "terminal", false);
}

function openSurface(surface: SurfaceId, whole: boolean) {
  if (surfaceSession === null) {
    return;
  }
  workspace.select(surfaceSession);
  if (surface === "aside") {
    openDraft({ project: workspace.selected?.project ?? "" });
    return;
  }
  if (surface === "diff" && whole) {
    registry.open(reviewRoute("changes"));
    return;
  }
  if (isPanelSurface(surface)) {
    showPanel(surfaceSession, surface, whole);
  }
}

function closeSurfaces(session: string) {
  surfaces.close(session);
  if (panelOverlay) {
    hidePanel();
  }
}

function choosePaletteCommand(choice: PaletteChoice) {
  paletteOpen = false;
  if (choice.kind === "select") {
    workspace.select(choice.name);
    return;
  }
  if (choice.kind === "open") {
    registry.open({ source: "plugin", view: choice.view, params: {} });
    return;
  }
  if (choice.kind === "layout") {
    void registry.recallLayout(choice.name);
    return;
  }
  if (choice.kind === "follow") {
    void workspace.follow(choice.session, choice.row, choice.mode);
    return;
  }
  if (choice.kind === "draft") {
    openDraft(choice.form);
    return;
  }
  if (choice.kind === "account") {
    void workspace.setAccount(choice.session, choice.profile);
    return;
  }
  if (choice.kind === "settings") {
    registry.open(settingsRoute(choice.section));
    return;
  }
  runAction(choice.action);
}

function shortcutAction(event: KeyboardEvent): string | undefined {
  return commandForPress(shortcutTargets, event);
}

function togglePaletteOnShortcut(event: KeyboardEvent) {
  const step = paletteShortcutStep({
    action: shortcutAction(event),
    blocked: newSessionOpen || firstRunOpen,
    searchAvailable: (subagentsScreen !== null || fleetOpen) && sessionSearch !== null,
    paletteOpen,
  });
  if (step === "ignore") {
    return;
  }
  event.preventDefault();
  if (step === "focus-search") {
    sessionSearch?.focus();
    return;
  }
  runAction("palette");
}

function onkeydown(event: KeyboardEvent) {
  const command = shortcutAction(event);
  if (!isBuiltinShortcutId(command) || command === "palette" || (command === "focus" && paletteOpen)) {
    return;
  }
  event.preventDefault();
  runAction(shortcutActions[command]);
}

const onShortcutKeydown = ignoreConsumed(onkeydown);

onMount(() => {
  void workspace.refresh();
  return () => workspace.dispose();
});
</script>

<svelte:window bind:innerWidth={viewportWidth} onkeydowncapture={togglePaletteOnShortcut} onkeydown={onShortcutKeydown} onfocus={() => void registry.refresh()} />

{#snippet sessionsPane()}
  {#if panes.list}
    <SessionList
      {workspace}
      {registry}
      version={workspace.version}
      selected={listSelection.session}
      thread={listSelection.thread}
      threadsShown={subagentsScreen !== null}
      bind:search={sessionSearch}
      bind:pinned
      {history}
      turnRunning={workspace.turnRunning}
      onselect={(name) => {
        workspace.select(name);
        if (subagentsScreen !== null || fleetOpen) {
          registry.open(sessionsRoute);
        }
        if (sidebarOverlay) {
          hideSidebar();
        }
      }}
      onthread={(root, name) => {
        registry.open(subagentsRoute(root, name, "fil"));
        if (sidebarOverlay) {
          hideSidebar();
        }
      }}
      onprevious={() => goTo(history.previous())}
      onnext={() => goTo(history.next())}
      overlay={sidebarOverlay}
      onhide={hideSidebar}
      onnew={openNewSession}
    />
  {/if}
{/snippet}
{#snippet sessionDetails()}
  {#if panes.panel && workspace.selected}
    {@const session = workspace.selected}
    {@const opened = surfaces.layoutOf(session.name)}
    {#if opened !== null}
      <SessionSurfacesPanel
        {workspace}
        {registry}
        {session}
        layout={opened}
        overlay={panelOverlay}
        onselect={(surface) => surfaces.select(session.name, surface)}
        onadd={() => (surfaces.menuOpen = true)}
        onshrink={() => surfaces.shrink(session.name)}
        onclose={() => closeSurfaces(session.name)}
      />
    {:else}
      <SessionPanel {registry} {workspace} {session} overlay={panelOverlay} onclose={hidePanel} />
    {/if}
  {/if}
{/snippet}
<ShellColumn>
{#snippet children()}
<Frame>
  {#if !settingsOpen && !firstRunShown}
    <AppRail {registry} {signals} firstRunEnabled={workspace.everOnline} blocked={workspace.everOnline && !workspace.online ? t("daemon.awaitingLink") : undefined} {picker} oncreateapp={createAppSession} />
  {/if}
  {#if !workspace.everOnline && workspace.connection.state === "offline"}
    <Pane label={t("conversation.label")}>
      {#snippet header()}{/snippet}
      <Offline
        outage={workspace.connection}
        now={workspace.now}
        onretry={() => workspace.reconnect()}
        onstart={() => workspace.start()}
      />
    </Pane>
  {:else if !workspace.everOnline}
    <Pane label={t("conversation.label")}>
      {#snippet header()}{/snippet}
      <Connecting starting={workspace.connection.state === "starting"} />
    </Pane>
  {:else if firstRunOpen}
    <FirstRun
      {workspace}
      onclose={closeFirstRun}
      onnewsession={openNewSessionFromFirstRun}
      onsettings={openSettingsFromFirstRun}
    />
  {:else if fleetOpen}
    {@render sessionsPane()}
    <FleetView
      {workspace}
      {pinned}
      sidebarOpen={panes.list}
      {sidebarOverlay}
      onshowsidebar={() => apply(afterListRequest(layout))}
      onhosts={() => registry.open(settingsRoute("hosts"))}
      onopen={(name) => {
        workspace.select(name);
        registry.open(sessionsRoute);
      }}
      onnew={openNewSession}
      onrules={() => registry.open(settingsRoute("approvals"))}
    />
  {:else if reviewOpen}
    <ReviewScreen
      {workspace}
      {registry}
      actions={screenActions}
      {reviewersPanel}
      initialTab={reviewTab}
      list={panes.list}
      {sidebarOverlay}
      onhidelist={hideSidebar}
      onconversation={() => registry.open(sessionsRoute)}
      sessions={sessionsPane}
    />
  {:else if agentsOpen}
    <AgentsView
      {workspace}
      opened={registry.route.params.agent ?? null}
      openedTab={agentTabOf(registry.route)}
      onopen={(name) => {
        workspace.select(name);
        registry.open(sessionsRoute);
      }}
      onnewsession={(name) => {
        newSessionForm = { agent: name };
        registry.open(sessionsRoute);
        newSessionOpen = true;
      }}
    />
  {:else if subagentsScreen !== null}
    {@render sessionsPane()}
    <SubagentsView
      {workspace}
      {registry}
      parent={subagentsScreen.parent}
      focus={subagentsScreen.focus}
      mode={subagentsScreen.mode}
      {surfaces}
      onsurface={openSurface}
      sidebarOpen={panes.list}
      {sidebarOverlay}
      panelOpen={panes.panel}
      {panelOverlay}
      onshowsidebar={() => apply(afterListRequest(layout))}
      ontogglepanel={() => apply(afterPanelRequest(layout, hasSelection))}
      onopenpalette={() => (paletteOpen = true)}
      onconversation={() => {
        workspace.select(subagentsScreen.parent);
        registry.open(sessionsRoute);
      }}
      onfil={(parent, focus) => registry.open(subagentsRoute(parent, focus, "fil"))}
      onlignee={(parent, focus) => {
        layout.panelOpen = true;
        registry.open(subagentsRoute(parent, focus, "lignee"));
      }}
    />
  {:else if settingsOpen}
    <SettingsView
      {registry}
      version={workspace.version}
      daemonOnline={workspace.online}
      health={workspace.health}
      notices={workspace}
      onclose={() => registry.open(sessionsRoute)}
      ondraft={openDraft}
      onterminal={showTerminal}
      bind:navOpen={settingsNavOpen}
    />
  {:else if pluginRoute !== null && gallerySource !== null}
    {#key pluginRoute}
      <GalleryView
        {workspace}
        title={pluginTitle}
        source={gallerySource}
        params={pluginRoute.params}
        {sidebarOverlay}
        {panelOverlay}
        onsession={(name) => {
          workspace.select(name);
          registry.open(sessionsRoute);
        }}
        onsort={createSortSession}
      />
    {/key}
  {:else if pluginRoute !== null}
    <PluginView
      kind={pluginScreen === null ? "" : pluginScreen.kind}
      title={pluginTitle}
      root={pluginScreen === null ? null : pluginScreen.root}
      params={pluginRoute.params}
      {registry}
    />
  {:else}
    {@render sessionsPane()}
    {#if newSessionOpen}
      <NewSession
        {workspace}
        preset={newSessionForm}
        onaddprovider={(form) => {
          newSessionForm = form;
          registry.open(settingsRoute("providers"));
        }}
        onclose={() => {
          newSessionOpen = false;
          newSessionForm = {};
        }}
      />
    {:else}
      <Conversation
        {workspace}
        sidebarOpen={panes.list}
        {sidebarOverlay}
        panelOpen={panes.panel}
        focused={panes.focusedView}
        ontogglefocus={() => apply(afterFocusToggle(layout, hasSelection))}
        onshowsidebar={() => apply(afterListRequest(layout))}
        ontogglepanel={() => apply(afterPanelRequest(layout, hasSelection))}
        onopenpalette={() => (paletteOpen = true)}
        {surfaces}
        onsurface={openSurface}
        {registry}
        side={sessionDetails}
      />
    {/if}
  {/if}
  <ToastStack {workspace} {registry} />
  {#if paletteOpen}
    <CommandPalette
      sessions={workspace.sessions}
      badgeOf={(session) =>
        sessionBadge(session, workspace.signalsOf(session.name))}
      now={workspace.daemonNow ?? Date.now()}
      projects={workspace.projects}
      current={workspace.selected}
      accounts={workspace.usageLimits}
      contributed={registry.contributedActions}
      layouts={registry.persistent ? registry.layouts.map((layout) => layout.name) : []}
      gatewayChecks={workspace.gatewayChecks}
      brandMark={(kind) => registry.brandMark(kind)}
      settings={registry.settings}
      view={registry.route.view}
      offered={screenActions.offered}
      {platform}
      shortcuts={registry.shortcuts}
      onchoose={choosePaletteCommand}
      onclose={() => {
        paletteOpen = false;
      }}
    />
  {/if}
</Frame>
{/snippet}
{#snippet footer()}
  <StatusItems {registry} />
{/snippet}
</ShellColumn>
