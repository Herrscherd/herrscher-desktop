<script lang="ts">
import { onMount, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Frame, Pane } from "../lib/ui";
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
  isFocusShortcut,
  readFocusFlag,
  visiblePanes,
  writeFocusFlag,
} from "../model/focus";
import { collapsesSidebar, overlaysPanel } from "../model/layout";
import { isPaletteShortcut, type PaletteChoice } from "../model/palette";
import { defaultSettingsSection, type SettingsSection } from "../model/settings";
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
import ReviewView from "./ReviewView.svelte";
import SessionList from "./SessionList.svelte";
import SessionPanel from "./SessionPanel.svelte";
import SettingsView from "./SettingsView.svelte";
import ToastStack from "./ToastStack.svelte";

interface Props {
  workspace: Workspace;
}

let { workspace }: Props = $props();

const { t } = useLocale();
let layout = $state<FocusState>({
  focused: readFocusFlag(focusStorage()),
  sidebarOpen: true,
  panelOpen: true,
});
let newSessionOpen = $state(false);
let newSessionAgent = $state("");
let firstRunOpen = $state(false);
let fleetOpen = $state(false);
let agentsOpen = $state(false);
let reviewOpen = $state(false);
let settingsOpen = $state(false);
let settingsSection = $state<SettingsSection>(defaultSettingsSection);
let firstRunChecked = false;
let paletteOpen = $state(false);
let viewportWidth = $state(window.innerWidth);
let opener: HTMLElement | null = null;
const platform = globalThis.navigator?.platform ?? "";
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
  firstRunOpen = false;
  markFirstRunSeen(firstRunStorage());
}

function openNewSessionFromFirstRun() {
  closeFirstRun();
  newSessionOpen = true;
}

$effect(() => {
  if (!firstRunChecked && workspace.online) {
    firstRunChecked = true;
    firstRunOpen = shouldOpenFirstRun(true, hasSeenFirstRun(firstRunStorage()));
    if (firstRunOpen) {
      paletteOpen = false;
    }
  }
});

function choosePaletteCommand(choice: PaletteChoice) {
  paletteOpen = false;
  if (choice.kind === "select") {
    workspace.select(choice.name);
    return;
  }
  if (choice.kind === "account") {
    void workspace.setAccount(choice.session, choice.profile);
    return;
  }
  if (choice.kind === "settings") {
    settingsSection = choice.section;
    settingsOpen = true;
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

function togglePaletteOnShortcut(event: KeyboardEvent) {
  if (isPaletteShortcut(event, platform) && !newSessionOpen && !firstRunOpen) {
    event.preventDefault();
    if (!paletteOpen) {
      rememberOpener();
    }
    paletteOpen = !paletteOpen;
  }
}

function onkeydown(event: KeyboardEvent) {
  if (!paletteOpen && isFocusShortcut(event)) {
    event.preventDefault();
    apply(afterFocusToggle(layout, hasSelection));
  } else if (settingsOpen && !paletteOpen && event.key === "Escape") {
    settingsOpen = false;
  } else if (!paletteOpen && !newSessionOpen && !firstRunOpen && closeOverlayOnEscape(event)) {
    event.preventDefault();
  }
}

onMount(() => {
  void workspace.refresh();
  return () => workspace.dispose();
});
</script>

<svelte:window bind:innerWidth={viewportWidth} onkeydowncapture={togglePaletteOnShortcut} {onkeydown} />

<Frame>
  <AppRail
    {running}
    {firstRunOpen}
    firstRunEnabled={workspace.online}
    {fleetOpen}
    {agentsOpen}
    {reviewOpen}
    {settingsOpen}
    onfirstrun={() => {
      fleetOpen = false;
      agentsOpen = false;
      reviewOpen = false;
      settingsOpen = false;
      firstRunOpen = true;
    }}
    onfleet={() => {
      firstRunOpen = false;
      agentsOpen = false;
      reviewOpen = false;
      settingsOpen = false;
      fleetOpen = true;
    }}
    onagents={() => {
      firstRunOpen = false;
      fleetOpen = false;
      reviewOpen = false;
      settingsOpen = false;
      agentsOpen = true;
    }}
    onreview={() => {
      firstRunOpen = false;
      fleetOpen = false;
      agentsOpen = false;
      settingsOpen = false;
      reviewOpen = true;
    }}
    onsessions={() => {
      firstRunOpen = false;
      fleetOpen = false;
      agentsOpen = false;
      reviewOpen = false;
      settingsOpen = false;
    }}
    onsettings={() => {
      firstRunOpen = false;
      fleetOpen = false;
      agentsOpen = false;
      reviewOpen = false;
      settingsSection = defaultSettingsSection;
      settingsOpen = true;
    }}
  />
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
    <FirstRun onclose={closeFirstRun} onnewsession={openNewSessionFromFirstRun} />
  {:else if fleetOpen}
    <FleetView
      {workspace}
      onopen={(name) => {
        workspace.select(name);
        fleetOpen = false;
      }}
      onnew={() => {
        fleetOpen = false;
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
        agentsOpen = false;
      }}
      onnewsession={(name) => {
        newSessionAgent = name;
        agentsOpen = false;
        newSessionOpen = true;
      }}
    />
  {:else if settingsOpen}
    <SettingsView
      version={workspace.version}
      daemonOnline={workspace.online}
      initialSection={settingsSection}
      onclose={() => {
        settingsOpen = false;
      }}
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
      />
    {/if}
    {#if panes.panel && workspace.selected}
      <SessionPanel
        {workspace}
        session={workspace.selected}
        overlay={panelOverlay}
        onclose={hidePanel}
      />
    {/if}
  {/if}
  <ToastStack {workspace} />
  {#if paletteOpen}
    <CommandPalette
      sessions={workspace.sessions}
      current={workspace.selected}
      accounts={workspace.usageLimits}
      onchoose={choosePaletteCommand}
      onclose={() => {
        paletteOpen = false;
      }}
    />
  {/if}
</Frame>
