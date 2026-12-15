<script lang="ts">
import { onMount, tick, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Frame, firstConnected, Pane, ShellColumn } from "../lib/ui";
import { builtinShortcutTargets, commandForPress, zoomActionOf } from "../model/commandShortcuts";
import { ignoreConsumed } from "../model/consumedKeys";
import {
  firstRunStorage,
  hasSeenFirstRun,
  markFirstRunSeen,
  shouldOpenFirstRun,
} from "../model/firstRun";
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
import { collapsesSidebar, overlaysPanel } from "../model/layout";
import type { PaletteChoice } from "../model/palette";
import { nativeRoute, sessionsRoute, settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { Workspace } from "../model/workspace.svelte";
import AgentsView from "./AgentsView.svelte";
import AppRail from "./AppRail.svelte";
import CommandPalette from "./CommandPalette.svelte";
import Connecting from "./Connecting.svelte";
import Conversation from "./Conversation.svelte";
import FirstRun from "./FirstRun.svelte";
import FleetView from "./FleetView.svelte";
import NewSession from "./NewSession.svelte";
import Offline from "./Offline.svelte";
import PluginView from "./PluginView.svelte";
import ReviewView from "./ReviewView.svelte";
import SessionList from "./SessionList.svelte";
import SessionPanel from "./SessionPanel.svelte";
import SettingsView from "./SettingsView.svelte";
import StatusItems from "./StatusItems.svelte";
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
let newSessionOpen = $state(false);
let newSessionAgent = $state("");
let firstRunChecked = false;
let paletteOpen = $state(false);
let viewportWidth = $state(window.innerWidth);
let opener: HTMLElement | null = null;
const platform = globalThis.navigator?.platform ?? "";
const firstRunOpen = $derived(registry.isRouteActive(nativeRoute("firstRun")));
const fleetOpen = $derived(registry.isRouteActive(nativeRoute("fleet")));
const agentsOpen = $derived(registry.isRouteActive(nativeRoute("agents")));
const reviewOpen = $derived(registry.isRouteActive(nativeRoute("review")));
const settingsOpen = $derived(registry.isRouteActive(nativeRoute("settings")));
const pluginRoute = $derived(registry.route.source === "plugin" ? registry.route : null);
const pluginText = $derived(pluginRoute === null ? null : registry.viewText(pluginRoute.view));
const pluginScreen = $derived(pluginRoute === null ? null : registry.viewScreen(pluginRoute.view));
const pluginTitle = $derived(
  pluginRoute === null ? "" : pluginText === null ? pluginRoute.view : label(pluginText),
);
const shortcutTargets = $derived(builtinShortcutTargets(platform, registry.shortcuts));
const hasSelection = $derived(workspace.selected !== null);
const running = $derived(workspace.sessions.filter((session) => session.status === "running").length);
const panes = $derived(visiblePanes({ ...layout, hasSelection }));
const sidebarOverlay = $derived(collapsesSidebar(viewportWidth));
const panelOverlay = $derived(overlaysPanel(viewportWidth));

function apply(next: FocusState) {
  if (next.focused !== layout.focused) {
    writeFocusFlag(focusStorage(), next.focused);
  }
  if ((next.panelOpen && !layout.panelOpen) || (next.sidebarOpen && !layout.sidebarOpen)) {
    rememberOpener();
  }
  layout = next;
}

function rememberOpener() {
  if (document.activeElement instanceof HTMLElement) {
    opener = document.activeElement;
  }
}

function restoreOpener() {
  opener?.focus();
  opener = null;
}

function hideSidebar() {
  layout = { ...layout, sidebarOpen: false };
  restoreOpener();
}

function hidePanel() {
  layout = { ...layout, panelOpen: false };
  restoreOpener();
}

interface ReturnPoint {
  view: string;
  element: HTMLElement;
}

const viewKey = $derived(`${registry.route.source}:${registry.route.view}`);
const sessionsKey = `${sessionsRoute.source}:${sessionsRoute.view}`;
let renderedViewKey: string | undefined;
let triggerPoint: ReturnPoint | null = null;

function focusedElement(): HTMLElement | null {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
}

function restoreTrigger(point: ReturnPoint) {
  if (focusedElement() !== null) {
    return;
  }
  firstConnected([
    point.element,
    document.getElementById(point.element.id),
    document.querySelector<HTMLElement>('[aria-current="page"]'),
  ])?.focus();
}

$effect.pre(() => {
  const next = viewKey;
  untrack(() => {
    if (renderedViewKey === undefined) {
      renderedViewKey = next;
      return;
    }
    if (next === renderedViewKey) {
      return;
    }
    const returning = triggerPoint?.view === renderedViewKey ? triggerPoint : null;
    const opener = focusedElement();
    triggerPoint = next === sessionsKey || opener === null ? null : { view: next, element: opener };
    renderedViewKey = next;
    if (returning !== null) {
      void tick().then(() => restoreTrigger(returning));
    }
  });
});

function isComposerEntry(target: EventTarget | null): boolean {
  return target instanceof HTMLTextAreaElement;
}

function closeOverlayOnEscape(event: KeyboardEvent): boolean {
  if (event.key !== "Escape" || isComposerEntry(event.target)) {
    return false;
  }
  if (panelOverlay && panes.panel) {
    hidePanel();
    return true;
  }
  if (sidebarOverlay && panes.list) {
    hideSidebar();
    return true;
  }
  return false;
}

$effect(() => {
  if (sidebarOverlay) {
    untrack(() => {
      layout = { ...layout, sidebarOpen: false };
    });
  }
});

$effect(() => {
  if (panelOverlay) {
    untrack(() => {
      layout = { ...layout, panelOpen: false };
    });
  }
});

function closeFirstRun() {
  markFirstRunSeen(firstRunStorage());
  registry.open(sessionsRoute);
}

function openNewSessionFromFirstRun() {
  closeFirstRun();
  newSessionOpen = true;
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
  if (choice.kind === "account") {
    void workspace.setAccount(choice.session, choice.profile);
    return;
  }
  if (choice.kind === "settings") {
    registry.open(settingsRoute(choice.section));
    return;
  }
  switch (choice.action) {
    case "newSession":
      newSessionOpen = true;
      return;
    case "reconnect":
      void workspace.reconnect();
      return;
    case "toggleFocus":
      apply(afterFocusToggle(layout, hasSelection));
      return;
    case "togglePanel":
      apply(afterPanelRequest(layout, hasSelection));
      return;
  }
}

function shortcutAction(event: KeyboardEvent): string | undefined {
  return commandForPress(shortcutTargets, event);
}

function togglePaletteOnShortcut(event: KeyboardEvent) {
  if (shortcutAction(event) === "palette" && !newSessionOpen && !firstRunOpen) {
    event.preventDefault();
    if (!paletteOpen) {
      rememberOpener();
    }
    paletteOpen = !paletteOpen;
  }
}

function onkeydown(event: KeyboardEvent) {
  const command = shortcutAction(event);
  const zoom = zoomActionOf(command);
  if (zoom !== undefined) {
    event.preventDefault();
    void registry.changeZoom(zoom);
  } else if (!paletteOpen && command === "focus") {
    event.preventDefault();
    apply(afterFocusToggle(layout, hasSelection));
  } else if (settingsOpen && !paletteOpen && event.key === "Escape") {
    registry.open(sessionsRoute);
  } else if (!paletteOpen && !newSessionOpen && !firstRunOpen && closeOverlayOnEscape(event)) {
    event.preventDefault();
  }
}

const onShortcutKeydown = ignoreConsumed(onkeydown);

onMount(() => {
  void workspace.refresh();
  return () => workspace.dispose();
});
</script>

<svelte:window bind:innerWidth={viewportWidth} onkeydowncapture={togglePaletteOnShortcut} onkeydown={onShortcutKeydown} onfocus={() => void registry.refresh()} />

<ShellColumn>
{#snippet children()}
<Frame>
  {#if !settingsOpen}
    <AppRail {registry} {running} firstRunEnabled={workspace.online} />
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
    <FirstRun {workspace} onclose={closeFirstRun} onnewsession={openNewSessionFromFirstRun} />
  {:else if fleetOpen}
    <FleetView
      {workspace}
      onopen={(name) => {
        workspace.select(name);
        registry.open(sessionsRoute);
      }}
      onnew={() => {
        registry.open(sessionsRoute);
        newSessionOpen = true;
      }}
    />
  {:else if reviewOpen}
    <ReviewView {workspace} />
  {:else if agentsOpen}
    <AgentsView
      {workspace}
      onopen={(name) => {
        workspace.select(name);
        registry.open(sessionsRoute);
      }}
      onnewsession={(name) => {
        newSessionAgent = name;
        registry.open(sessionsRoute);
        newSessionOpen = true;
      }}
    />
  {:else if settingsOpen}
    <SettingsView
      {registry}
      version={workspace.version}
      daemonOnline={workspace.online}
      onclose={() => registry.open(sessionsRoute)}
    />
  {:else if pluginRoute !== null}
    <PluginView
      kind={pluginScreen === null ? "" : pluginScreen.kind}
      title={pluginTitle}
      root={pluginScreen === null ? null : pluginScreen.root}
      params={pluginRoute.params}
      {registry}
    />
  {:else}
    {#if panes.list}
      <SessionList
        {workspace}
        version={workspace.version}
        selected={workspace.selectedName}
        turnRunning={workspace.turnRunning}
        onselect={(name) => {
          workspace.select(name);
          if (sidebarOverlay) {
            hideSidebar();
          }
        }}
        overlay={sidebarOverlay}
        onhide={hideSidebar}
        onnew={() => {
          newSessionOpen = true;
        }}
      />
    {/if}
    {#if newSessionOpen}
      <NewSession
        {workspace}
        presetAgent={newSessionAgent}
        onclose={() => {
          newSessionOpen = false;
          newSessionAgent = "";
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
        {registry}
      />
    {/if}
    {#if panes.panel && workspace.selected}
      <SessionPanel
        {registry}
        {workspace}
        session={workspace.selected}
        overlay={panelOverlay}
        onclose={hidePanel}
      />
    {/if}
  {/if}
  <ToastStack {workspace} {registry} />
  {#if paletteOpen}
    <CommandPalette
      sessions={workspace.sessions}
      projects={workspace.projects}
      current={workspace.selected}
      accounts={workspace.usageLimits}
      contributed={registry.contributedActions}
      layouts={registry.persistent ? registry.layouts.map((layout) => layout.name) : []}
      settings={registry.settings}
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
