<script lang="ts">
import { onMount } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { ListItem, Monogram, Notice, Pane, SearchField, Sidebar, Stack, Text } from "../lib/ui";
import { agentSessions } from "../model/agentProfile";
import { type AgentOption, agentDetail, agentInitial, filterAgents } from "../model/agents";
import { loadAgents } from "../model/creation";
import type { Workspace } from "../model/workspace.svelte";
import AgentDetail from "./AgentDetail.svelte";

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

const visible = $derived(filterAgents(agents, query));
const current = $derived(agents.find((agent) => agent.name === picked) ?? agents[0] ?? null);

onMount(() => {
  void loadList();
});

async function loadList() {
  const listing = await loadAgents(language);
  loaded = true;
  if (listing.ok) {
    agents = listing.items;
  } else {
    listFailure = listing.failure;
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
        <SearchField bind:value={query} label={t("agents.searchLabel")} placeholder={t("agents.search")} />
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
</Pane>
