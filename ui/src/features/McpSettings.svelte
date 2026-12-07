<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Dot, Notice, Select, type SelectGroup, Spacer, Stack, Text } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { currentAgent } from "../model/agents";
import { loadAgents, loadMCPServers, loadSelfToolsCheck } from "../model/creation";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import { formatCount, type MCPServerRow, type SelfToolsCheck, serverNote } from "../model/mcp";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let selfTools = $state<Reading<SelfToolsCheck> | null>(null);
let agents = $state<Listing<AgentOption> | null>(null);
let picked = $state("");
let servers = $state<Reading<MCPServerRow[]> | null>(null);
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

{#snippet serverRow(server: MCPServerRow)}
  <Card>
    <Stack direction="column" gap={2}>
      <Stack direction="row" gap={2} align="center">
        <Dot tone="idle" />
        <Text weight={500} mono>{server.name}</Text>
        <Spacer />
        <Text size="sm" tone="mu" mono>{server.transport}</Text>
      </Stack>
      <Text size="sm" tone="mu">{t(serverNote(server))}</Text>
    </Stack>
  </Card>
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

  <Stack direction="column" gap={3}>
    <Text as="h3" weight={600}>{t("mcp.self.title")}</Text>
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
          <Stack direction="row" gap={2} align="center">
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
  </Stack>

  <Stack direction="column" gap={3}>
    <Text as="h3" weight={600}>{t("mcp.agents.title")}</Text>
    {#if agents === null}
      <Text tone="di">{daemonOnline ? t("mcp.loading") : t("mcp.offline")}</Text>
    {:else if !agents.ok}
      <Notice
        lead={t(`failure.${agents.failure.code}`)}
        detail={agents.failure.detail === "" ? t("daemon.noDetail") : agents.failure.detail}
      />
    {:else if agents.items.length === 0}
      <Text tone="di">{t("mcp.agents.none")}</Text>
    {:else}
      <Select bind:value={picked} label={t("mcp.agents.label")} groups={agentGroups} />
      {#if servers === null}
        <Text tone="di">{t("mcp.loading")}</Text>
      {:else if !servers.ok}
        <Notice
          lead={t(`failure.${servers.failure.code}`)}
          detail={servers.failure.detail === "" ? t("daemon.noDetail") : servers.failure.detail}
        />
      {:else}
        <Stack direction="column" gap={3}>
          {#each servers.value as server (server.name)}
            {@render serverRow(server)}
          {/each}
        </Stack>
        {#if servers.value.length === 0}
          <Text tone="di">{t("mcp.servers.none")}</Text>
        {:else}
          <Text size="xs" tone="di">{t("mcp.servers.weight")}</Text>
        {/if}
      {/if}
    {/if}
  </Stack>
</Stack>
