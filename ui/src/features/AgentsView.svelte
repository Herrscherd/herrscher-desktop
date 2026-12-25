<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  IconButton,
  ListItem,
  Pane,
  SearchField,
  Sidebar,
  Stack,
  Text,
  UserPlus,
} from "../lib/ui";
import { agentDirectory } from "../model/agentDirectory.svelte";
import { agentSessions } from "../model/agentProfile";
import { currentAgent, filterAgents } from "../model/agents";
import { loadAgents } from "../model/creation";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { Workspace } from "../model/workspace.svelte";
import AgentDetail from "./AgentDetail.svelte";
import AgentMonogram from "./AgentMonogram.svelte";
import BrandMark from "./BrandMark.svelte";
import DaemonSection from "./DaemonSection.svelte";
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
let creating = $state(false);

const directory = agentDirectory(() => loadAgents(language), () => workspace.online);
const agents = $derived(directory.value ?? []);
const visible = $derived(filterAgents(agents, query));
const current = $derived(currentAgent(visible, picked));

function duplicated(created: string) {
  query = "";
  picked = created;
  void directory.reload();
}

function closeCreation(created: string | null) {
  creating = false;
  if (created !== null) {
    query = "";
    picked = created;
    void directory.reload();
  }
}
</script>

<Pane label={t("agents.label")}>
  <Stack direction="row" align="stretch" grow>
    <Sidebar label={t("agents.listLabel")} headPadding="0">
      {#snippet header()}
        <Stack direction="column" grow>
          <Stack direction="row" gap={1} align="center" height="var(--size-44)" paddingCss="0 var(--space-8) 0 var(--space-14)">
            <Stack grow>
              <Text as="h2" fontSize="var(--fs-13-5)" lineHeight="var(--lh-19-575)" weight={600} tone="fg">{t("agents.title")}</Text>
            </Stack>
            <IconButton glyph={UserPlus} label={t("agents.create.open")} onclick={() => { creating = true; }} />
          </Stack>
          <Stack direction="row" paddingCss="0 var(--space-8) var(--space-6)">
            <SearchField bind:value={query} label={t("agents.searchLabel")} placeholder={t("agents.search")} />
          </Stack>
        </Stack>
      {/snippet}
      <Stack direction="row" gapCss="var(--space-5)" align="center" paddingCss="var(--space-8) var(--space-14) var(--space-3)" height="var(--size-26-9)">
        <Stack grow>
          <Text size="xs" weight={500} tone="di" lineHeight="var(--lh-15-95)">{t("agents.listLabel")}</Text>
        </Stack>
        <Text size="xs" tone="di" numeric>{agents.length}</Text>
      </Stack>
      <DaemonSection
        resource={directory}
        loadingKey="agents.loading"
        offlineKey="agents.offline"
        staleKey="daemon.stale"
        emptyKey="agents.none"
        isEmpty={(items) => items.length === 0}
        lineSize="xs"
      >
        {#snippet content()}
          {#if directory.failure === null && visible.length === 0 && agents.length > 0}
            <Text size="xs" tone="di">{t("agents.noMatch")}</Text>
          {/if}
          {#each visible as agent (agent.name)}
            {@const sessionCount = agentSessions(workspace.sessions, agent.name).length}
            <ListItem active={current?.name === agent.name} onclick={() => { picked = agent.name; }}>
              <Stack direction="row" gap={2} align="center">
                <AgentMonogram name={agent.name} color={agent.color} />
                <Stack direction="column" grow>
                  <Text tone="fg" fontSize="var(--fs-12-5)" lineHeight="var(--lh-16-25)" weight={500} truncate>{agent.name}</Text>
                  {#if agent.tags.length > 0}
                    <Text size="xs" tone="di" lineHeight="var(--lh-14-3)" truncate>{agent.tags.join(", ")}</Text>
                  {/if}
                  <Text size="xs" tone="di" numeric>
                    {t(sessionCount === 1 ? "agents.sessionCount.one" : "agents.sessionCount.many", { count: sessionCount })}
                  </Text>
                </Stack>
                <BrandMark name={agent.backend} size="mark" />
              </Stack>
            </ListItem>
          {/each}
        {/snippet}
      </DaemonSection>
    </Sidebar>
    {#if current !== null}
      <AgentDetail
        name={current.name}
        color={current.color}
        sessions={agentSessions(workspace.sessions, current.name)}
        agents={agents}
        {onopen}
        onduplicated={duplicated}
        {onnewsession}
        health={workspace.health}
        daemonOnline={workspace.online}
      />
    {/if}
  </Stack>
  {#if creating}
    <NewAgent agents={agents} onclose={closeCreation} health={workspace.health} />
  {/if}
</Pane>
