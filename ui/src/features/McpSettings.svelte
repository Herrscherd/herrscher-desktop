<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Chip,
  Dot,
  ListItem,
  Monogram,
  Notice,
  SearchField,
  Segmented,
  Select,
  type SelectGroup,
  Spacer,
  Stack,
  Switch,
  Text,
  TextField,
} from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { agentInitial, currentAgent } from "../model/agents";
import {
  loadAgents,
  loadMCPRegistry,
  loadMCPServers,
  loadSelfToolsCheck,
} from "../model/creation";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import {
  exposureKey,
  filterMCPRows,
  formatCount,
  isAttention,
  type MCPFilterMode,
  type MCPRegistryRow,
  type MCPRuleWord,
  type MCPServerRow,
  type SelfToolsCheck,
  type ServerState,
  serverNote,
  serverState,
} from "../model/mcp";
import {
  addRemoteServer,
  addStdioServer,
  connectServer,
  importServers,
  setServerDisabled,
  setToolRule,
} from "../model/mcpActions";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const SELF_KEY = "";
const RULE_WORDS: readonly MCPRuleWord[] = ["auto", "ask", "never"];

type AddKind = "stdio" | "remote";

const { language, t } = useLocale();
let selfTools = $state<Reading<SelfToolsCheck> | null>(null);
let agents = $state<Listing<AgentOption> | null>(null);
let picked = $state("");
let registry = $state<Reading<MCPRegistryRow[]> | null>(null);
let weightsByAgent = $state<Map<string, Reading<MCPServerRow[]>>>(new Map());
let selectedKey = $state(SELF_KEY);
let lastRead = $state<number | null>(null);
let query = $state("");
let mode = $state<MCPFilterMode>("all");
let addKind = $state<AddKind>("stdio");
let draftName = $state("");
let draftCommand = $state("");
let draftArgs = $state("");
let draftUrl = $state("");
let importFrom = $state("");
let importTrust = $state(false);
let importFailed = $state(false);
let busy = $state(false);
let writeFailure = $state<Failure | null>(null);
const startSelfTools = latestRequests();
const startAgents = latestRequests();
const startRegistry = latestRequests();
const startWeights = latestRequests();

const agentGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: agents?.ok ? agents.items.map((agent) => ({ value: agent.name, label: agent.name })) : [],
  },
]);

const agentNames = $derived(agents?.ok ? agents.items.map((agent) => agent.name) : []);
const registryRows = $derived(registry?.ok ? registry.value : []);
const weightRows = $derived(weightRowsOf(picked));
const pickedRead = $derived(weightsByAgent.get(picked));
const weightByName = $derived(new Map(weightRows.map((server) => [server.name, server])));
const visibleRows = $derived(filterMCPRows(registryRows, query, mode));
const selectedServer = $derived(registryRows.find((server) => server.name === selectedKey));
const attentionCount = $derived(registryRows.filter(isAttention).length);
const measuredCount = $derived(weightRows.filter((server) => server.measured).length);
const weightTokens = $derived(
  weightRows.reduce((sum, server) => (server.measured ? sum + server.tokens : sum), 0),
);
const filterOptions = $derived([
  { value: "all", label: t("mcp.filter.all") },
  { value: "attention", label: t("mcp.filter.attention") },
]);
const addOptions = $derived([
  { value: "stdio", label: t("mcp.add.stdio") },
  { value: "remote", label: t("mcp.add.remote") },
]);
const ruleOptions = $derived(RULE_WORDS.map((word) => ({ value: word, label: t(`mcp.rule.${word}`) })));

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void loadSelfTools();
      void loadAgentList();
      void loadRegistry();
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
        void loadWeights();
      }
    },
  );
}

async function loadRegistry() {
  await applyLatest(
    startRegistry,
    () => loadMCPRegistry(language),
    (next) => {
      registry = next;
      if (next.ok) {
        markRead();
      }
    },
  );
}

function weightRowsOf(agent: string): MCPServerRow[] {
  const read = weightsByAgent.get(agent);
  return read?.ok ? read.value : [];
}

function isAvailable(server: MCPRegistryRow, agent: string): boolean {
  return weightRowsOf(agent).some((row) => row.name === server.name);
}

function isKnown(agent: string): boolean {
  return weightsByAgent.get(agent)?.ok === true;
}

async function loadAllWeights(names: string[]): Promise<Map<string, Reading<MCPServerRow[]>>> {
  const entries = await Promise.all(
    names.map(async (name) => [name, await loadMCPServers(language, name)] as const),
  );
  return new Map(entries);
}

async function loadWeights() {
  const names = agentNames;
  await applyLatest(
    startWeights,
    () => loadAllWeights(names),
    (next) => {
      weightsByAgent = next;
    },
  );
}

async function refresh() {
  await loadRegistry();
  await loadWeights();
}

async function write(action: () => Promise<Failure | null>): Promise<Failure | null> {
  busy = true;
  writeFailure = await action();
  busy = false;
  if (writeFailure === null) {
    await refresh();
  }
  return writeFailure;
}

function addServer() {
  const name = draftName.trim();
  if (addKind === "stdio") {
    void write(() => addStdioServer({ name, command: draftCommand.trim(), args: draftArgs }, language));
  } else {
    void write(() => addRemoteServer({ name, url: draftUrl.trim() }, language));
  }
}

async function importFile(trustTracked: boolean) {
  importFailed = (await write(() => importServers(importFrom.trim(), trustTracked, language))) !== null;
}

function toggleServer(server: MCPRegistryRow, agent: string, available: boolean) {
  void write(() =>
    setServerDisabled(server.name, !available, { agent, session: "", defaults: false }, language),
  );
}

function stateOf(server: MCPRegistryRow): ServerState {
  if (picked === "") {
    return serverState(rowOf(server), language);
  }
  if (pickedRead === undefined) {
    return { tone: "idle", label: "mcp.state.loading", params: {} };
  }
  if (!pickedRead.ok) {
    return { tone: "idle", label: "mcp.state.unreadable", params: {} };
  }
  if (!isAvailable(server, picked)) {
    return { tone: "idle", label: "mcp.state.unused", params: { agent: picked } };
  }
  return serverState(rowOf(server), language);
}

function connect(server: MCPRegistryRow) {
  void write(() => connectServer(server.name, language));
}

function setRule(server: MCPRegistryRow, tool: string, rule: MCPRuleWord) {
  void write(() => setToolRule(server.name, tool, rule, language));
}

function rowOf(server: MCPRegistryRow): MCPServerRow {
  const weight = weightByName.get(server.name);
  return {
    name: server.name,
    transport: server.transport,
    measured: weight?.measured ?? false,
    tools: weight?.tools ?? 0,
    tokens: weight?.tokens ?? 0,
    cause: server.cause,
  };
}

function toolsOf(server: MCPRegistryRow): string[] {
  const names = server.weight?.toolNames ?? [];
  return [...new Set([...names, ...Object.keys(server.toolRules)])].sort();
}

function exposureText(exposure: string): string {
  const key = exposureKey(exposure);
  return t("mcp.self.exposure", { exposure: key === null ? t("mcp.self.exposure.unknown") : t(key) });
}

function failureText(failure: Failure): string {
  return failure.detail === "" ? t("daemon.noDetail") : failure.detail;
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
          <Text size="xs" tone="di">{t("mcp.self.builtin")}</Text>
        </Stack>
        <Text size="xs" tone="di" numeric>{enabled ? t("mcp.self.on") : t("mcp.self.off")}</Text>
      </Stack>
    </ListItem>
  {/if}
{/snippet}

{#snippet serverRow(server: MCPRegistryRow)}
  {@const state = stateOf(server)}
  <ListItem
    active={selectedKey === server.name}
    onclick={() => {
      selectedKey = server.name;
    }}
  >
    <Stack direction="row" gap={2} align="center">
      <Dot tone={state.tone} />
      <Stack direction="column" gap={0} grow>
        <Text size="sm" weight={500} mono>{server.name}</Text>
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
          <Text size="xs" tone="di">{exposureText(selfTools.value.facts.exposure)}</Text>
        {/if}
      </Stack>
    </Card>
  {/if}
{/snippet}

{#snippet serverDetail(server: MCPRegistryRow)}
  {@const weight = weightByName.get(server.name)}
  {@const state = stateOf(server)}
  <Stack direction="column" gap={3}>
    <Stack direction="row" gap={2} align="center" wrap>
      <Text as="h3" weight={600} mono>{server.name}</Text>
      <Chip tone={state.tone === "idle" ? "neutral" : state.tone} size="xs">{t(state.label, state.params)}</Chip>
    </Stack>
    <Text size="sm" tone="mu" mono>{server.transport}</Text>
    <Card>
      <Stack direction="column" gap={2}>
        <Switch
          checked={isAvailable(server, picked)}
          label={t("mcp.action.enabledFor", { agent: picked })}
          disabled={busy || picked === "" || !isKnown(picked)}
          onchange={(checked) => toggleServer(server, picked, checked)}
        />
        {#if weight?.measured}
          <Text size="sm" tone="mu" numeric>{t("mcp.state.measured", { count: formatCount(language, weight.tools) })}</Text>
          <Text size="sm" tone="mu" numeric>{t("mcp.tokens", { tokens: formatCount(language, weight.tokens) })}</Text>
        {/if}
        <Text size="xs" tone="di">{t(serverNote(rowOf(server)))}</Text>
        {#if server.journal !== ""}
          <Text size="xs" tone="di">{t("mcp.journal.label")}</Text>
          <Text size="xs" tone="mu" mono>{server.journal}</Text>
        {/if}
      </Stack>
    </Card>
    <Card flush>
      {#snippet header()}
        <Text size="md" weight={500} tone="fg">{t("mcp.available.title")}</Text>
        <Spacer />
        <Text size="xs" tone="di" numeric>{t("mcp.available.count", { count: formatCount(language, agentNames.filter((agent) => isAvailable(server, agent)).length), total: formatCount(language, agentNames.length) })}</Text>
      {/snippet}
      <Stack direction="column" gap={0}>
        {#each agentNames as agent (agent)}
          <Stack direction="column" justify="center" minHeight={46} paddingCss="6px 14px" divided>
            <Stack direction="row" gap={3} align="center">
              <Monogram letter={agentInitial(agent)} size="row" />
              <Text size="sm" mono>{agent}</Text>
              <Spacer />
              <Switch
                checked={isAvailable(server, agent)}
                label={t("mcp.available.for", { agent })}
                disabled={busy || !isKnown(agent)}
                onchange={(checked) => toggleServer(server, agent, checked)}
              />
            </Stack>
          </Stack>
        {/each}
      </Stack>
    </Card>
    {#if server.url !== "" && server.status !== "connected"}
      <Button variant="outline" size="sm" disabled={busy} onclick={() => connect(server)}>{t("mcp.action.connect")}</Button>
    {/if}
    {#each toolsOf(server) as tool (tool)}
      <Stack direction="row" gap={2} align="center" wrap>
        <Text size="sm" mono>{tool}</Text>
        <Spacer />
        <Segmented
          label={t("mcp.rule.label", { tool })}
          options={ruleOptions}
          value={server.toolRules[tool] ?? "ask"}
          onselect={(rule) => setRule(server, tool, rule as MCPRuleWord)}
        />
      </Stack>
    {/each}
  </Stack>
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg">{t("mcp.title")}</Text>
    <Text size="sm" tone="di">{t("mcp.intro")}</Text>
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("mcp.stale")} />
  {/if}
  {#if lastRead !== null}
    <Text size="xs" tone="di" numeric>{t("mcp.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
  {/if}
  {#if writeFailure !== null}
    <Notice lead={t(`failure.${writeFailure.code}`)} detail={failureText(writeFailure)} />
  {/if}

  {#if registry?.ok}
    <Stack direction="row" gap={3} align="stretch">
      {@render stat(t("mcp.stats.servers"), formatCount(language, registryRows.length), t("mcp.stats.measured", { count: formatCount(language, measuredCount) }))}
      {@render stat(t("mcp.stats.attention"), formatCount(language, attentionCount), t("mcp.stats.failed"))}
      {@render stat(t("mcp.stats.weight"), formatCount(language, weightTokens), t("mcp.stats.weightDetail"))}
    </Stack>
  {/if}

  <Stack direction="row" gap={5} align="start" wrap>
    <Stack direction="column" gap={2} grow>
      <Select bind:value={picked} label={t("mcp.agents.label")} groups={agentGroups} />
      <Stack direction="row" gap={2} align="center" wrap>
        <SearchField bind:value={query} label={t("mcp.search.label")} placeholder={t("mcp.search.placeholder")} />
        <Segmented label={t("mcp.filter.label")} options={filterOptions} value={mode} onselect={(next) => (mode = next as MCPFilterMode)} />
      </Stack>
      {#if agents === null}
        <Text tone="di">{daemonOnline ? t("mcp.loading") : t("mcp.offline")}</Text>
      {:else if !agents.ok}
        <Notice
          lead={t(`failure.${agents.failure.code}`)}
          detail={agents.failure.detail === "" ? t("daemon.noDetail") : agents.failure.detail}
        />
      {:else if agents.items.length === 0}
        <Text tone="di">{t("mcp.agents.none")}</Text>
      {:else if registry === null}
        <Text tone="di">{t("mcp.loading")}</Text>
      {:else if !registry.ok}
        <Notice
          lead={t(`failure.${registry.failure.code}`)}
          detail={registry.failure.detail === "" ? t("daemon.noDetail") : registry.failure.detail}
        />
      {:else if registryRows.length === 0}
        <Text tone="di">{t("mcp.servers.none")}</Text>
      {:else if visibleRows.length === 0}
        <Text tone="di">{t("mcp.servers.noMatch")}</Text>
      {:else}
        <Text size="xs" tone="di">{t("mcp.servers.weight")}</Text>
      {/if}
      {#if pickedRead !== undefined && !pickedRead.ok}
        <Notice lead={t(`failure.${pickedRead.failure.code}`)} detail={failureText(pickedRead.failure)} />
      {/if}
      {@render selfRow()}
      {#each visibleRows as server (server.name)}
        {@render serverRow(server)}
      {/each}

      <Stack direction="column" gap={2}>
        <Segmented label={t("mcp.add.kind")} options={addOptions} value={addKind} onselect={(kind) => (addKind = kind as AddKind)} />
        <TextField label={t("mcp.add.name")} placeholder={t("mcp.add.namePlaceholder")} bind:value={draftName} />
        {#if addKind === "stdio"}
          <TextField label={t("mcp.add.command")} placeholder={t("mcp.add.commandPlaceholder")} bind:value={draftCommand} />
          <TextField label={t("mcp.add.args")} placeholder={t("mcp.add.argsPlaceholder")} bind:value={draftArgs} />
        {:else}
          <TextField label={t("mcp.add.url")} placeholder={t("mcp.add.urlPlaceholder")} bind:value={draftUrl} />
        {/if}
        <Button
          variant="primary"
          size="sm"
          disabled={busy || draftName.trim() === "" || (addKind === "stdio" ? draftCommand.trim() === "" : draftUrl.trim() === "")}
          onclick={addServer}
        >{t("mcp.add.submit")}</Button>
      </Stack>

      <Stack direction="column" gap={2}>
        <Text as="h3" size="sm" weight={600}>{t("mcp.import.title")}</Text>
        <TextField label={t("mcp.import.from")} placeholder={t("mcp.import.fromPlaceholder")} bind:value={importFrom} />
        <Stack direction="row" gap={2} align="center">
          <Switch checked={importTrust} label={t("mcp.import.trust")} disabled={busy} onchange={(checked) => (importTrust = checked)} />
          <Text size="sm">{t("mcp.import.trust")}</Text>
        </Stack>
        <Button variant="outline" size="sm" disabled={busy || importFrom.trim() === ""} onclick={() => importFile(importTrust)}>{t("mcp.import.submit")}</Button>
        {#if importFailed}
          <Notice lead={t("mcp.import.trustHint")} />
          <Button variant="outline" size="sm" disabled={busy} onclick={() => importFile(true)}>{t("mcp.import.trustConfirm")}</Button>
        {/if}
      </Stack>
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
