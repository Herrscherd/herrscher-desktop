<script lang="ts">
import { onMount } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  IconButton,
  ListItem,
  Monogram,
  Notice,
  Pane,
  SearchField,
  Sidebar,
  Stack,
  Text,
  UserPlus,
} from "../lib/ui";
import { agentSessions } from "../model/agentProfile";
import {
  type AgentOption,
  agentDetail,
  agentInitial,
  currentAgent,
  filterAgents,
} from "../model/agents";
import { loadAgents } from "../model/creation";
import { latestRequests } from "../model/latestRequests";
import type { Workspace } from "../model/workspace.svelte";
import AgentDetail from "./AgentDetail.svelte";
import NewAgent from "./NewAgent.svelte";

interface Props {
  workspace: Workspace;
  onopen: (name: string) => void;
}

let { workspace, onopen }: Props = $props();

const { language, t } = useLocale();
let agents = $state<AgentOption[]>([]);
let loaded = $state(false);
let listFailure = $state<Failure | null>(null);
let query = $state("");
let picked = $state<string | null>(null);
let creating = $state(false);

const visible = $derived(filterAgents(agents, query));
const current = $derived(currentAgent(visible, picked));
const startListLoad = latestRequests();

onMount(() => {
  void loadList();
});

async function loadList() {
  const isLatest = startListLoad();
  const listing = await loadAgents(language);
  if (!isLatest()) {
    return;
  }
  loaded = true;
  if (listing.ok) {
    agents = listing.items;
  } else {
    listFailure = listing.failure;
  }
}

function closeCreation(created: string | null) {
  creating = false;
  if (created !== null) {
    query = "";
    picked = created;
    void loadList();
  }
}
</script>

<Pane label={t("agents.label")}>
  {#snippet header()}
    <Text as="h2" size="md" weight={600}>{t("agents.title")}</Text>
  {/snippet}
  <Stack direction="row" align="stretch" grow>
    <Sidebar label={t("agents.listLabel")}>
      {#snippet header()}
        <Stack direction="row" gap={1} align="center">
          <Stack grow>
            <SearchField bind:value={query} label={t("agents.searchLabel")} placeholder={t("agents.search")} />
          </Stack>
          <IconButton glyph={UserPlus} label={t("agents.create.open")} onclick={() => { creating = true; }} />
        </Stack>
      {/snippet}
      {#if listFailure !== null}
        <Notice
          lead={t(`failure.${listFailure.code}`)}
          detail={listFailure.detail === "" ? t("daemon.noDetail") : listFailure.detail}
        />
      {:else if !loaded}
        <Text size="xs" tone="di">{t("agents.loading")}</Text>
      {:else if agents.length === 0}
        <Text size="xs" tone="di">{t("agents.none")}</Text>
      {:else if visible.length === 0}
        <Text size="xs" tone="di">{t("agents.noMatch")}</Text>
      {/if}
      {#each visible as agent (agent.name)}
        <ListItem active={current?.name === agent.name} onclick={() => { picked = agent.name; }}>
          <Stack direction="row" gap={2} align="center">
            <Monogram letter={agentInitial(agent.name)} />
            <Stack direction="column">
              <Text tone="fg" size="sm" weight={500} truncate>{agent.name}</Text>
              {#if agentDetail(agent) !== ""}
                <Text size="xs" tone="di" truncate>{agentDetail(agent)}</Text>
              {/if}
            </Stack>
          </Stack>
        </ListItem>
      {/each}
    </Sidebar>
    {#if current !== null}
      <AgentDetail
        name={current.name}
        sessions={agentSessions(workspace.sessions, current.name)}
        {onopen}
      />
    {/if}
  </Stack>
  {#if creating}
    <NewAgent {agents} onclose={closeCreation} />
  {/if}
</Pane>
