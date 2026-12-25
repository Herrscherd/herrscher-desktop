<script lang="ts">
import { useLocale } from "../i18n/context";
import { Pane, Stack } from "../lib/ui";
import { agentDirectory } from "../model/agentDirectory.svelte";
import { agentSessions } from "../model/agentProfile";
import { bareStudio, studioOf } from "../model/agentStudio";
import { currentAgent, filterAgents } from "../model/agents";
import type { AgentTab } from "../model/agentTabs";
import { AvatarImages, provideAvatarImages } from "../model/avatarImages.svelte";
import { loadDaemonVerbs } from "../model/commands";
import { loadAgents } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { Workspace } from "../model/workspace.svelte";
import AgentDetail from "./AgentDetail.svelte";
import AgentSidebar from "./AgentSidebar.svelte";
import NewAgent from "./NewAgent.svelte";

interface Props {
  workspace: Workspace;
  onopen: (name: string) => void;
  onnewsession: (name: string) => void;
}

let { workspace, onopen, onnewsession }: Props = $props();

const { language, t } = useLocale();
let query = $state("");
let picked = $state<string | null>(fixtureOverlay()?.agent ?? null);
let tab = $state<AgentTab>(fixtureOverlay()?.agentTab ?? "profile");
let startingSoul = $state<string | null>(null);

const directory = agentDirectory(() => loadAgents(language), () => workspace.online);
const verbs = daemonResource(() => loadDaemonVerbs(language).then(readingOfListing), { online: () => workspace.online });
const studio = $derived(verbs.value === null ? bareStudio : studioOf(verbs.value));
const agents = $derived(directory.value ?? []);
const visible = $derived(filterAgents(agents, query));
const current = $derived(currentAgent(visible, picked));

provideAvatarImages(new AvatarImages(language, () => studio));

async function show(name: string | null) {
  query = "";
  await directory.reload();
  picked = name;
}

function closeCreation(created: string | null) {
  startingSoul = null;
  if (created !== null) {
    void show(created);
  }
}
</script>

<Pane label={t("agents.label")}>
  <Stack direction="row" align="stretch" grow>
    <AgentSidebar
      {directory}
      {visible}
      {current}
      bind:query
      sessions={workspace.sessions}
      schedules={workspace.schedules}
      {studio}
      online={workspace.online}
      onpick={(name) => { picked = name; }}
      oncreate={() => { startingSoul = ""; }}
      onsoul={() => { tab = "soul"; }}
      ontemplate={(soul) => { startingSoul = soul; }}
    />
    {#if current !== null}
      <AgentDetail
        agent={current}
        bind:tab
        sessions={agentSessions(workspace.sessions, current.name)}
        {agents}
        organisations={workspace.person?.organisations ?? []}
        {studio}
        {onopen}
        onsaved={(name) => void show(name)}
        ondeleted={() => void show(null)}
        onduplicated={(name) => void show(name)}
        {onnewsession}
        health={workspace.health}
        daemonOnline={workspace.online}
      />
    {/if}
  </Stack>
  {#if startingSoul !== null}
    <NewAgent {agents} {startingSoul} onclose={closeCreation} health={workspace.health} />
  {/if}
</Pane>
