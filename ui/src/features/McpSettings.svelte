<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Chip, Dot, ListItem, Notice, Select, type SelectGroup, Spacer, Stack, Text } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { currentAgent } from "../model/agents";
import { loadAgents, loadMCPServers, loadSelfToolsCheck } from "../model/creation";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import {
  formatCount,
  type MCPServerRow,
  type SelfToolsCheck,
  serverNote,
  serverState,
} from "../model/mcp";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const SELF_KEY = "";

const { language, t } = useLocale();
let selfTools = $state<Reading<SelfToolsCheck> | null>(null);
let agents = $state<Listing<AgentOption> | null>(null);
let picked = $state("");
let servers = $state<Reading<MCPServerRow[]> | null>(null);
let selectedKey = $state(SELF_KEY);
let lastRead = $state<number | null>(null);
const startSelfTools = latestRequests();
const startAgents = latestRequests();
const startServers = latestRequests();

const agentGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: agents?.ok ? agents.items.map((agent) => ({ value: agent.name, label: agent.name })) : [],
  },
]);

const serverRows = $derived(servers?.ok ? servers.value : []);
const selectedServer = $derived(serverRows.find((server) => server.name === selectedKey));
const attentionCount = $derived(serverRows.filter((server) => server.cause === "start").length);
const measuredCount = $derived(serverRows.filter((server) => server.measured).length);
const weightTokens = $derived(
  serverRows.reduce((sum, server) => (server.measured ? sum + server.tokens : sum), 0),
);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void loadSelfTools();
      void loadAgentList();
    });
  }
});

$effect(() => {
  const agent = picked;
  if (daemonOnline && agent !== "") {
    untrack(() => {
      void loadServers(agent);
    });
  }
});

function markRead() {
  lastRead = Date.now();
}

async function loadSelfTools() {
  await applyLatest(
    startSelfTools,
    () => loadSelfToolsCheck(language),
    (next) => {
      selfTools = next;
      if (next.ok) {
        markRead();
      }
    },
  );
}

async function loadAgentList() {
  await applyLatest(
    startAgents,
    () => loadAgents(language),
    (next) => {
      agents = next;
      if (next.ok) {
        picked = currentAgent(next.items, picked)?.name ?? "";
        markRead();
      }
    },
  );
}

async function loadServers(agent: string) {
  servers = null;
  await applyLatest(
    startServers,
    () => loadMCPServers(language, agent),
    (next) => {
      servers = next;
      if (next.ok) {
        markRead();
      }
    },
  );
}
</script>

{#snippet stat(label: string, value: string, detail: string)}
  <Card grow>
    <Stack direction="column" gap={1}>
      <Text size="xs" tone="di">{label}</Text>
      <Text size="lg" weight={600} numeric>{value}</Text>
      <Text size="xs" tone="di">{detail}</Text>
    </Stack>
  </Card>
{/snippet}

{#snippet selfRow()}
  {#if selfTools?.ok && selfTools.value.kind === "present"}
    {@const enabled = selfTools.value.facts.enabled}
    <ListItem
      active={selectedKey === SELF_KEY}
      onclick={() => {
        selectedKey = SELF_KEY;
      }}
    >
      <Stack direction="row" gap={2} align="center">
        <Dot tone={enabled ? "ok" : "idle"} />
        <Stack direction="column" gap={0} grow>
          <Text size="sm" weight={500} mono truncate>herrscher</Text>
          <Text size="xs" tone="di" truncate>{t("mcp.self.builtin")}</Text>
        </Stack>
        <Text size="xs" tone="di" numeric>{enabled ? t("mcp.self.on") : t("mcp.self.off")}</Text>
      </Stack>
    </ListItem>
  {/if}
{/snippet}

{#snippet serverRow(server: MCPServerRow)}
  {@const state = serverState(server, language)}
  <ListItem
    active={selectedKey === server.name}
    onclick={() => {
      selectedKey = server.name;
    }}
  >
    <Stack direction="row" gap={2} align="center">
      <Dot tone={state.tone} />
      <Stack direction="column" gap={0} grow>
        <Text size="sm" weight={500} mono truncate>{server.name}</Text>
        <Text size="xs" tone="di" mono truncate>{server.transport}</Text>
      </Stack>
      <Text size="xs" tone="di" numeric>{t(state.label, state.params)}</Text>
    </Stack>
  </ListItem>
{/snippet}

{#snippet selfDetail()}
  {#if selfTools === null}
    <Text tone="di">{daemonOnline ? t("mcp.loading") : t("mcp.offline")}</Text>
  {:else if !selfTools.ok}
    <Notice
      lead={t(`failure.${selfTools.failure.code}`)}
      detail={selfTools.failure.detail === "" ? t("daemon.noDetail") : selfTools.failure.detail}
    />
  {:else if selfTools.value.kind === "absent"}
    <Text tone="di">{t("mcp.self.absent")}</Text>
  {:else}
    <Card>
      <Stack direction="column" gap={2}>
        <Stack direction="row" gap={2} align="center" wrap>
          <Dot tone={selfTools.value.facts.enabled ? "ok" : "idle"} />
          <Text weight={500} mono>herrscher</Text>
          <Spacer />
          <Text size="sm" tone="mu">
            {selfTools.value.facts.enabled ? t("mcp.self.on") : t("mcp.self.off")}
          </Text>
        </Stack>
        {#if selfTools.value.facts.enabled}
          <Text size="sm" tone="mu" numeric>{t("mcp.self.tools", { count: formatCount(language, selfTools.value.facts.tools) })}</Text>
          <Text size="sm" tone="mu" numeric>{t("mcp.self.bytes", { bytes: formatCount(language, selfTools.value.facts.schemaBytes) })}</Text>
          <Text size="xs" tone="di">{t("mcp.self.exposure", { exposure: selfTools.value.facts.exposure })}</Text>
        {/if}
      </Stack>
    </Card>
  {/if}
{/snippet}

{#snippet serverDetail(server: MCPServerRow)}
  {@const state = serverState(server, language)}
  <Stack direction="column" gap={3}>
    <Stack direction="row" gap={2} align="center" wrap>
      <Text as="h3" weight={600} mono>{server.name}</Text>
      <Chip tone={state.tone === "idle" ? "neutral" : state.tone} size="xs">{t(state.label, state.params)}</Chip>
    </Stack>
    <Text size="sm" tone="mu" mono>{server.transport}</Text>
    <Card>
      <Stack direction="column" gap={2}>
        {#if server.measured}
          <Text size="sm" tone="mu" numeric>{t("mcp.state.measured", { count: formatCount(language, server.tools) })}</Text>
          <Text size="sm" tone="mu" numeric>{t("mcp.tokens", { tokens: formatCount(language, server.tokens) })}</Text>
        {/if}
        <Text size="xs" tone="di">{t(serverNote(server))}</Text>
      </Stack>
    </Card>
  </Stack>
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="md" weight={600}>{t("mcp.title")}</Text>
    <Text size="sm" tone="di">{t("mcp.intro")}</Text>
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("mcp.stale")} />
  {/if}
  {#if lastRead !== null}
    <Text size="xs" tone="di" numeric>{t("mcp.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
  {/if}

  {#if servers?.ok}
    <Stack direction="row" gap={3} align="stretch">
      {@render stat(t("mcp.stats.servers"), formatCount(language, serverRows.length), t("mcp.stats.measured", { count: formatCount(language, measuredCount) }))}
      {@render stat(t("mcp.stats.attention"), formatCount(language, attentionCount), t("mcp.stats.failed"))}
      {@render stat(t("mcp.stats.weight"), formatCount(language, weightTokens), t("mcp.stats.weightDetail"))}
    </Stack>
  {/if}

  <Stack direction="row" gap={5} align="start">
    <Stack direction="column" gap={2} grow>
      <Select bind:value={picked} label={t("mcp.agents.label")} groups={agentGroups} />
      {#if agents === null}
        <Text tone="di">{daemonOnline ? t("mcp.loading") : t("mcp.offline")}</Text>
      {:else if !agents.ok}
        <Notice
          lead={t(`failure.${agents.failure.code}`)}
          detail={agents.failure.detail === "" ? t("daemon.noDetail") : agents.failure.detail}
        />
      {:else if agents.items.length === 0}
        <Text tone="di">{t("mcp.agents.none")}</Text>
      {:else if servers === null}
        <Text tone="di">{t("mcp.loading")}</Text>
      {:else if !servers.ok}
        <Notice
          lead={t(`failure.${servers.failure.code}`)}
          detail={servers.failure.detail === "" ? t("daemon.noDetail") : servers.failure.detail}
        />
      {:else if serverRows.length === 0}
        <Text tone="di">{t("mcp.servers.none")}</Text>
      {:else}
        <Text size="xs" tone="di">{t("mcp.servers.weight")}</Text>
      {/if}
      {@render selfRow()}
      {#each serverRows as server (server.name)}
        {@render serverRow(server)}
      {/each}
    </Stack>

    <Stack direction="column" gap={3} grow>
      {#if selectedServer !== undefined}
        {@render serverDetail(selectedServer)}
      {:else}
        {@render selfDetail()}
      {/if}
    </Stack>
  </Stack>
</Stack>
