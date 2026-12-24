<script lang="ts">
import { onMount } from "svelte";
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
import { applyAgentListing, emptyAgentList } from "../model/agentList";
import { agentSessions } from "../model/agentProfile";
import { agentInitial, currentAgent, filterAgents } from "../model/agents";
import { loadAgents } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Workspace } from "../model/workspace.svelte";
import AgentDetail from "./AgentDetail.svelte";
import NewAgent from "./NewAgent.svelte";

interface Props {
  workspace: Workspace;
  onopen: (name: string) => void;
  onnewsession: (name: string) => void;
}

let { workspace, onopen, onnewsession }: Props = $props();

const { language, t } = useLocale();
let list = $state(emptyAgentList);
let query = $state("");
let picked = $state<string | null>(fixtureOverlay()?.agent ?? null);
let creating = $state(false);

const visible = $derived(filterAgents(list.agents, query));
const current = $derived(currentAgent(visible, picked));
const startListLoad = latestRequests();

onMount(() => {
  void loadList();
});

async function loadList() {
  await applyLatest(startListLoad, () => loadAgents(language), (listing) => {
    list = applyAgentListing(list, listing);
  });
}

function duplicated(created: string) {
  query = "";
  picked = created;
  void loadList();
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
  <Stack direction="row" align="stretch" grow>
    <Sidebar label={t("agents.listLabel")}>
      {#snippet header()}
        <Stack direction="column" gap={2}>
          <Stack direction="row" gap={1} align="center">
            <Stack grow>
              <Text as="h2" fontSize="var(--fs-13-5)" lineHeight="var(--lh-19-575)" weight={600} tone="fg">{t("agents.title")}</Text>
            </Stack>
            <IconButton glyph={UserPlus} label={t("agents.create.open")} onclick={() => { creating = true; }} />
          </Stack>
          <SearchField bind:value={query} label={t("agents.searchLabel")} placeholder={t("agents.search")} />
        </Stack>
      {/snippet}
      <Stack direction="row" gapCss="var(--space-5)" align="center" paddingCss="var(--space-8) var(--space-14) var(--space-3)" height="var(--size-26-9)">
        <Stack grow>
          <Text size="xs" weight={500} tone="di" lineHeight="var(--lh-15-95)">{t("agents.listLabel")}</Text>
        </Stack>
        <Text size="xs" tone="di" numeric>{list.agents.length}</Text>
      </Stack>
      {#if list.failure !== null}
        <Notice
          lead={failureLead(list.failure, t)}
          detail={failureDetail(list.failure, t)}
        />
      {:else if !list.loaded}
        <Text size="xs" tone="di">{t("agents.loading")}</Text>
      {:else if list.agents.length === 0}
        <Text size="xs" tone="di">{t("agents.none")}</Text>
      {:else if visible.length === 0}
        <Text size="xs" tone="di">{t("agents.noMatch")}</Text>
      {/if}
      {#each visible as agent (agent.name)}
        {@const sessionCount = agentSessions(workspace.sessions, agent.name).length}
        <ListItem active={current?.name === agent.name} onclick={() => { picked = agent.name; }}>
          <Stack direction="row" gap={2} align="center">
            <Monogram letter={agentInitial(agent.name)} />
            <Stack direction="column">
              <Stack direction="row" gap={1} align="center">
                <Text tone="fg" fontSize="var(--fs-12-5)" lineHeight="var(--lh-16-25)" weight={500} truncate>{agent.name}</Text>
              </Stack>
              {#if agent.tags.length > 0}
                <Text size="xs" tone="di" lineHeight="var(--lh-14-3)" truncate>{agent.tags.join(", ")}</Text>
              {/if}
              <Text size="xs" tone="di" numeric>
                {t(sessionCount === 1 ? "agents.sessionCount.one" : "agents.sessionCount.many", { count: sessionCount })}
              </Text>
            </Stack>
          </Stack>
        </ListItem>
      {/each}
    </Sidebar>
    {#if current !== null}
      <AgentDetail
        name={current.name}
        sessions={agentSessions(workspace.sessions, current.name)}
        agents={list.agents}
        {onopen}
        onduplicated={duplicated}
        {onnewsession}
        health={workspace.health}
        daemonOnline={workspace.online}
      />
    {/if}
  </Stack>
  {#if creating}
    <NewAgent agents={list.agents} onclose={closeCreation} health={workspace.health} />
  {/if}
</Pane>
