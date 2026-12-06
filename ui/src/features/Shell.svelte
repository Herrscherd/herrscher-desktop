<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../i18n/context";
import { Frame, Pane } from "../lib/ui";
import { loadVersion } from "../model/app";
import { subagentsOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import AppRail from "./AppRail.svelte";
import Connecting from "./Connecting.svelte";
import Conversation from "./Conversation.svelte";
import Offline from "./Offline.svelte";
import SessionList from "./SessionList.svelte";
import SessionPanel from "./SessionPanel.svelte";

interface Props {
  workspace: Workspace;
}

let { workspace }: Props = $props();

const { t } = useLocale();
let sidebarOpen = $state(true);
let panelOpen = $state(true);
let version = $state("");
const running = $derived(workspace.sessions.filter((session) => session.status === "running").length);

onMount(() => {
  void loadVersion().then((value) => {
    version = value;
  });
  void workspace.refresh();
  return () => workspace.dispose();
});
</script>

<Frame>
  <AppRail {running} />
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
  {:else}
    {#if sidebarOpen}
      <SessionList
        {version}
        sessions={workspace.sessions}
        now={workspace.now}
        selected={workspace.selectedName}
        turnRunning={workspace.turnRunning}
        onselect={(name) => workspace.select(name)}
        onhide={() => {
          sidebarOpen = false;
        }}
      />
    {/if}
    <Conversation
      {workspace}
      {sidebarOpen}
      {panelOpen}
      onshowsidebar={() => {
        sidebarOpen = true;
      }}
      ontogglepanel={() => {
        panelOpen = !panelOpen;
      }}
    />
    {#if panelOpen && workspace.selected}
      <SessionPanel
        session={workspace.selected}
        subagents={subagentsOf(workspace.sessions, workspace.selected.name)}
        onclose={() => {
          panelOpen = false;
        }}
      />
    {/if}
  {/if}
</Frame>
