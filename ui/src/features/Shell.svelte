<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../i18n/context";
import { Frame, Pane } from "../lib/ui";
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
const running = $derived(workspace.sessions.filter((session) => session.status === "running").length);

onMount(() => {
  void workspace.refresh();
  return () => workspace.close();
});
</script>

<Frame>
  <AppRail connection={workspace.connection} {running} onreconnect={() => workspace.reconnect()} />
  {#if workspace.connection.state === "offline"}
    <Pane label={t("conversation.label")}>
      {#snippet header()}{/snippet}
      <Offline failure={workspace.connection.failure} onretry={() => workspace.reconnect()} />
    </Pane>
  {:else if workspace.connection.state === "checking" && workspace.sessions.length === 0}
    <Pane label={t("conversation.label")}>
      {#snippet header()}{/snippet}
      <Connecting />
    </Pane>
  {:else}
    {#if sidebarOpen}
      <SessionList
        sessions={workspace.sessions}
        selected={workspace.selectedName}
        connection={workspace.connection}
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
        onclose={() => {
          panelOpen = false;
        }}
      />
    {/if}
  {/if}
</Frame>
