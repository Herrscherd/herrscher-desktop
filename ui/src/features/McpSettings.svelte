<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Chip,
  CircleCheck,
  Coins,
  Dialog,
  Download,
  Globe,
  Icon,
  Kpi,
  ListItem,
  MessageSquare,
  Monogram,
  Notice,
  Plug,
  Plus,
  SearchField,
  Segmented,
  Select,
  type SelectGroup,
  Server,
  Stack,
  Switch,
  Terminal,
  Text,
  TextField,
  TriangleAlert,
  UsersGlyph,
} from "../lib/ui";
import { agentHue } from "../model/agentFields";
import type { AgentOption } from "../model/agents";
import { agentInitial, currentAgent } from "../model/agents";
import { loadAgents, loadMCPServers } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import { type Notice as CommandNotice, noticeLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import {
  agentServerState,
  availabilityTally,
  exposureKey,
  filterMCPRows,
  formatCount,
  isAttention,
  isKnownReading,
  isTrackedImportNotice,
  isWithheldCause,
  loadMCPRegistry,
  type MCPFilterMode,
  type MCPRegistryRow,
  type MCPRuleWord,
  type MCPServerRow,
  needsConnection,
  originOf,
  resolveSelection,
  type SelfToolsCheck,
  selfKey,
  serverHost,
  serverNote,
  serverRowOf,
  serverTools,
} from "../model/mcp";
import {
  addRemoteServer,
  addStdioServer,
  connectServer,
  importServers,
  setAgentUse,
  setDefaultUse,
  setToolRule,
} from "../model/mcpActions";
import { availabilityView } from "../model/mcpAvailability";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { daemonOnline, health }: Props = $props();

const RULE_WORDS: readonly MCPRuleWord[] = ["auto", "ask", "never"];

type AddKind = "stdio" | "remote";
type OpenDialog = "add" | "import";

const { language, t } = useLocale();
let selfTools = $state<Reading<SelfToolsCheck> | null>(null);
let agents = $state<Listing<AgentOption> | null>(null);
let picked = $state("");
let registry = $state<Listing<MCPRegistryRow> | null>(null);
let weightsByAgent = $state<Map<string, Reading<MCPServerRow[]>>>(new Map());
let selectedKey = $state(selfKey);
let lastRead = $state<number | null>(null);
let query = $state("");
let mode = $state<MCPFilterMode>("all");
let dialog = $state<OpenDialog | null>(null);
let addKind = $state<AddKind>("stdio");
let draftName = $state("");
let draftCommand = $state("");
let draftArgs = $state("");
let draftUrl = $state("");
let importFrom = $state("");
let importTrust = $state(false);
let importNotice = $state<CommandNotice | null>(null);
let importedBanner = $state<{ count: number; from: string } | null>(null);
let busy = $state(false);
let writeFailure = $state<Failure | null>(null);
let expandedAvailability = $state<string | null>(null);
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
const agentHues = $derived(new Map((agents?.ok ? agents.items : []).map((agent) => [agent.name, agentHue(agent.color)])));
const registryRows = $derived(registry?.ok ? registry.items : []);
const weightRows = $derived(weightRowsOf(picked));
const pickedRead = $derived(weightsByAgent.get(picked));
const weightByName = $derived(new Map(weightRows.map((server) => [server.name, server])));
const visibleRows = $derived(filterMCPRows(registryRows, query, mode));
const selfPresent = $derived(selfTools?.ok === true && selfTools.value.kind === "present");
const activeKey = $derived(resolveSelection(selectedKey, registryRows, selfPresent));
const selectedServer = $derived(registryRows.find((server) => server.name === activeKey));
const attentionCount = $derived(registryRows.filter(isAttention).length);
const measuredCount = $derived(weightRows.filter((server) => server.measured).length);
const weightTokens = $derived(
  weightRows.reduce((sum, server) => (server.measured ? sum + server.tokens : sum), 0),
);
const addKindOptions = $derived([
  { value: "stdio", label: t("mcp.add.stdio") },
  { value: "remote", label: t("mcp.add.remote") },
]);
const filterOptions = $derived([
  { value: "all", label: t("mcp.filter.all") },
  { value: "attention", label: t("mcp.filter.attention") },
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
    () => health.readSelfTools(language),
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
  return weightRowsOf(agent).some((row) => row.name === server.name && !isWithheldCause(row.cause));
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

function openDialog(next: OpenDialog) {
  importNotice = null;
  dialog = next;
}

function closeDialog() {
  importNotice = null;
  dialog = null;
}

async function addServer() {
  const name = draftName.trim();
  const failure =
    addKind === "stdio"
      ? await write(() => addStdioServer({ name, command: draftCommand.trim(), args: draftArgs }, language))
      : await write(() => addRemoteServer({ name, url: draftUrl.trim() }, language));
  if (failure === null) {
    closeDialog();
  }
}

function importedBannerKey(count: number): "mcp.imported.none" | "mcp.imported.one" | "mcp.imported.many" {
  if (count === 0) {
    return "mcp.imported.none";
  }
  return count === 1 ? "mcp.imported.one" : "mcp.imported.many";
}

async function importFile(trustTracked: boolean) {
  const from = importFrom.trim();
  importedBanner = null;
  busy = true;
  const outcome = await importServers(from, trustTracked, language);
  busy = false;
  importNotice = outcome.notice;
  writeFailure = outcome.failure;
  if (outcome.failure === null) {
    closeDialog();
    importedBanner = outcome.count === null ? null : { count: outcome.count, from };
    await refresh();
  }
}

function toggleServer(server: MCPRegistryRow, agent: string, available: boolean) {
  void write(() => setAgentUse(server.name, agent, available, language));
}

function toggleDefault(server: MCPRegistryRow, used: boolean) {
  void write(() => setDefaultUse(server.name, used, language));
}

function withheldText(names: readonly string[]): string {
  const joined = joinedNames(names, language);
  return names.length === 1
    ? t("mcp.available.missing.one", { names: joined })
    : t("mcp.available.missing.many", { names: joined });
}

function connect(server: MCPRegistryRow) {
  void write(() => connectServer(server.name, language));
}

function setRule(server: MCPRegistryRow, tool: string, rule: MCPRuleWord) {
  void write(() => setToolRule(server.name, tool, rule, language));
}

function exposureText(exposure: string): string {
  const key = exposureKey(exposure);
  return t("mcp.self.exposure", { exposure: key === null ? t("mcp.self.exposure.unknown") : t(key) });
}

function originText(server: MCPRegistryRow): string {
  const origin = originOf(server);
  return origin.kind === "added" ? t("mcp.origin.added") : t("mcp.origin.imported", { from: origin.from });
}

function chipTone(tone: string): "neutral" | "ok" | "warn" | "err" {
  return tone === "ok" || tone === "warn" || tone === "err" ? tone : "neutral";
}

function chipIcon(tone: string): typeof CircleCheck | undefined {
  return chipTone(tone) === "ok" ? CircleCheck : undefined;
}
</script>

{#snippet selfRow()}
  {#if selfTools?.ok && selfTools.value.kind === "present"}
    {@const facts = selfTools.value.facts}
    <ListItem active={activeKey === selfKey} height="var(--size-52)" onclick={() => (selectedKey = selfKey)}>
      <Stack direction="row" gap={3} align="center" paddingCss="0 var(--space-4)">
        <Monogram glyph={Plug} size="lg" tone="skill" glyphSize={15} />
        <Stack direction="column" gap={0} grow gapCss="var(--space-3)">
          <Stack direction="row" gap={2} align="center">
            <Text size="base" weight={500} tone="fg" truncate leading="tight">herrscher</Text>
            <Chip tone={facts.enabled ? "ok" : "neutral"} size="xs" leading="tight" icon={facts.enabled ? CircleCheck : undefined} iconSize={10}>{t("mcp.self.tools", { count: formatCount(language, facts.tools) })}</Chip>
          </Stack>
          <Stack direction="row" gap={2} align="center">
            <Icon glyph={Terminal} size={11} tone="di" />
            <Text size="caption" tone="di" truncate leading="tight">{t("mcp.self.builtin")}</Text>
          </Stack>
        </Stack>
      </Stack>
    </ListItem>
  {/if}
{/snippet}

{#snippet serverRow(server: MCPRegistryRow)}
  {@const state = agentServerState(server, picked, pickedRead, language)}
  {@const weight = weightByName.get(server.name)}
  {@const origin = server.url === "" ? Terminal : Globe}
  <ListItem active={activeKey === server.name} height="var(--size-52)" onclick={() => (selectedKey = server.name)}>
    <Stack direction="row" gap={3} align="center" paddingCss="0 var(--space-4)">
      <Monogram glyph={Plug} size="lg" tone="skill" glyphSize={15} />
      <Stack direction="column" gap={0} grow gapCss="var(--space-3)">
        <Stack direction="row" gap={2} align="center">
          <Text size="base" weight={500} tone="fg" truncate>{server.name}</Text>
          <Chip tone={chipTone(state.tone)} size="xs" icon={chipIcon(state.tone)} iconSize={10}>{t(state.label, state.params)}</Chip>
        </Stack>
        <Stack direction="row" gap={2} align="center">
          <Icon glyph={origin} size={11} tone="di" />
          <Text size="caption" tone="di" truncate leading="tight">{serverHost(server)}</Text>
        </Stack>
      </Stack>
      <Stack direction="column" gap={1} align="end">
        <Stack direction="row" gap={0} gapCss="var(--space-3)">
          {#if server.defaultUse}
            <Monogram glyph={MessageSquare} glyphSize={8} size="mini" tone="avatar" title={t("mcp.available.defaults")} />
          {/if}
          {#each agentNames.filter((agent) => isAvailable(server, agent)) as agent (agent)}
            <Monogram letter={agentInitial(agent)} size="mini" tone="avatar" hue={agentHues.get(agent)} tint="var(--on-fg)" ring={false} />
          {/each}
        </Stack>
        {#if weight?.measured}
          <Text size="xs" tone="mu" numeric>{t("mcp.tokens", { tokens: formatCount(language, weight.tokens) })}</Text>
        {/if}
      </Stack>
    </Stack>
  </ListItem>
{/snippet}

{#snippet selfDetail()}
  {#if selfTools === null}
    <Text tone="di">{daemonOnline ? t("mcp.loading") : t("mcp.offline")}</Text>
  {:else if !selfTools.ok}
    <Notice
      lead={failureLead(selfTools.failure, t)}
      detail={failureDetail(selfTools.failure, t)}
    />
  {:else if selfTools.value.kind === "absent"}
    <Text tone="di">{t("mcp.self.absent")}</Text>
  {:else}
    <Card>
      <Stack direction="column" gap={2} paddingCss="var(--space-14)">
        <Stack direction="row" gap={3} align="center">
          <Monogram glyph={Plug} size="xl" tone="tile" />
          <Stack direction="column" gap={0} grow>
            <Stack direction="row" gap={2} align="center">
              <Text size="base" weight={600} tone="fg">herrscher</Text>
              <Chip tone={selfTools.value.facts.enabled ? "ok" : "neutral"} size="xs">
                {selfTools.value.facts.enabled ? t("mcp.self.on") : t("mcp.self.off")}
              </Chip>
            </Stack>
            <Text size="xs" tone="di">{t("mcp.self.builtin")}</Text>
          </Stack>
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
  {@const state = agentServerState(server, picked, pickedRead, language)}
  {@const tally = availabilityTally(agentNames, (agent) => isAvailable(server, agent), server.defaultUse)}
  {@const availability = availabilityView(agentNames, (agent) => isAvailable(server, agent), expandedAvailability === server.name)}
  <Stack direction="column" gap={3}>
    <Stack direction="row" gap={3} align="center">
      <Monogram glyph={Plug} size="xl" tone="tile" />
      <Stack direction="column" gap={0} grow>
        <Stack direction="row" gap={2} align="center">
          <Text size="base" weight={600} tone="fg">{server.name}</Text>
          <Chip tone={chipTone(state.tone)} size="xs" icon={chipIcon(state.tone)} iconSize={10}>{t(state.label, state.params)}</Chip>
        </Stack>
        <Text size="xs" tone="di" mono>{serverHost(server)}</Text>
        <Text size="xs" tone="di">{originText(server)}</Text>
      </Stack>
    </Stack>
    {#if server.journal !== ""}
      <Text size="xs" tone="mu" mono>{server.journal}</Text>
    {/if}
    {#if needsConnection(server)}
      <Card tone="warn">
        <Stack direction="row" gap={3} align="center" paddingCss="var(--space-14)">
          <Stack direction="column" gap={0} grow>
            <Text size="sm" weight={500} tone="fg">{t("mcp.connect.title")}</Text>
          </Stack>
          <Button variant="primary" size="sm" disabled={busy} onclick={() => connect(server)}>{t("mcp.action.connect")}</Button>
        </Stack>
      </Card>
    {/if}
    <Card bare clip>
      {#snippet header()}
        <Stack direction="row" gap={2} align="center">
          <Stack direction="column" gap={0} grow>
            <Text size="md" weight={500} tone="fg">{t("mcp.available.title")}</Text>
          </Stack>
          <Text size="xs" tone="di" numeric>{t("mcp.available.count", { count: formatCount(language, tally.available), total: formatCount(language, tally.total) })}</Text>
        </Stack>
      {/snippet}
      <Stack direction="column" gap={0} divided>
        <Stack direction="row" gap={3} align="center" minHeight="var(--size-46)" paddingCss="var(--space-6) var(--space-14)">
          <Monogram glyph={MessageSquare} glyphSize={13} size="row" tone="avatar" title={t("mcp.available.defaults")} />
          <Stack direction="column" gap={0} grow>
            <Text size="md" tone="tx" leading="tight">{t("mcp.available.defaults")}</Text>
            <Text size="caption" tone="di" leading="tight" truncate>{t("mcp.available.defaultsHint")}</Text>
          </Stack>
          <Switch
            checked={server.defaultUse}
            label={t("mcp.available.forDefaults")}
            disabled={busy || registry === null}
            onchange={(checked) => toggleDefault(server, checked)}
          />
        </Stack>
        {#each availability.visible as agent (agent)}
          {@const agentState = agentServerState(server, agent, weightsByAgent.get(agent), language)}
          <Stack direction="row" gap={3} align="center" minHeight="var(--size-46)" paddingCss="var(--space-6) var(--space-14)">
            <Monogram letter={agentInitial(agent)} size="row" tone="avatar" hue={agentHues.get(agent)} tint="var(--on-fg)" ring={false} />
            <Stack direction="column" gap={0} grow>
              <Text size="md" tone="tx" leading="tight">{agent}</Text>
              <Text size="caption" tone="di" leading="tight" truncate>{t(agentState.label, agentState.params)}</Text>
            </Stack>
            <Switch
              checked={isAvailable(server, agent)}
              label={t("mcp.available.for", { agent })}
              disabled={busy || !isKnownReading(weightsByAgent.get(agent))}
              onchange={(checked) => toggleServer(server, agent, checked)}
            />
          </Stack>
        {/each}
        {#if availability.withheld.length > 0}
          <Stack direction="row" gap={2} align="center" minHeight="var(--space-32)" paddingCss="0 var(--space-14)">
            <Icon glyph={UsersGlyph} size={12} tone="di" />
            <Stack direction="column" gap={0} grow>
              <Text size="xs" tone="di" truncate>{withheldText(availability.withheld)}</Text>
            </Stack>
            <Button variant="ghostText" size="sm" onclick={() => (expandedAvailability = server.name)}>{t("mcp.available.showAll")}</Button>
          </Stack>
        {/if}
      </Stack>
    </Card>
    <Card>
      {#snippet header()}
        <Stack direction="row" gap={2} align="center">
          <Text size="sm" weight={500} tone="fg">{t("mcp.tools.title", { count: formatCount(language, serverTools(server).length) })}</Text>
          {#if weight?.measured}
            <Text size="xs" tone="di" numeric>{t("mcp.tokens", { tokens: formatCount(language, weight.tokens) })}</Text>
          {/if}
        </Stack>
      {/snippet}
      <Stack direction="column" gap={0} divided>
        {#each serverTools(server) as tool (tool)}
          <Stack direction="row" gap={3} align="center" paddingCss="var(--space-8) var(--space-14)">
            <Text size="xs" tone="fg" mono truncate>{tool}</Text>
            <Segmented
              label={t("mcp.rule.label", { tool })}
              options={ruleOptions}
              value={server.toolRules[tool] ?? "ask"}
              onselect={(rule) => setRule(server, tool, rule as MCPRuleWord)}
            />
          </Stack>
        {/each}
      </Stack>
    </Card>
    <Text size="xs" tone="di">{t(serverNote(serverRowOf(server, weight)))}</Text>
  </Stack>
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="row" gap={4} align="start">
    <Stack direction="column" gap={1} grow>
      <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("mcp.title")}</Text>
      <Text size="md" tone="mu" maxWidthCss="var(--size-620)">{t("mcp.intro")}</Text>
    </Stack>
    <Button size="sm" variant="outline" icon={Download} iconSize={13} loose disabled={busy} onclick={() => openDialog("import")}>{t("mcp.open.import")}</Button>
    <Button size="sm" variant="primary" icon={Plus} iconSize={13} loose disabled={busy} onclick={() => openDialog("add")}>{t("mcp.dialog.add")}</Button>
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("mcp.stale")} />
  {/if}
  {#if writeFailure !== null}
    <Notice lead={failureLead(writeFailure, t)} detail={failureDetail(writeFailure, t)} />
  {/if}

  {#if registry?.ok}
    <Stack direction="row" gap={3} wrap>
      <Kpi
        label={t("mcp.stats.servers")}
        value={formatCount(language, registryRows.length)}
        hint={t("mcp.stats.measured", { count: formatCount(language, measuredCount) })}
        glyph={Server}
        valueSize="figure"
        glyphTone="ok"
        grow
      />
      <Kpi
        label={t("mcp.stats.attention")}
        value={formatCount(language, attentionCount)}
        hint={t("mcp.stats.failed")}
        glyph={TriangleAlert}
        valueSize="figure"
        glyphTone="warn"
        grow
      />
      <Kpi
        label={t("mcp.stats.weight")}
        value={formatCount(language, weightTokens)}
        hint={t("mcp.stats.weightDetail")}
        glyph={Coins}
        valueSize="figure"
        grow
      />
    </Stack>
  {/if}

  {#if importedBanner !== null}
    <Card>
      <Stack direction="row" gap={3} align="center" paddingCss="var(--space-10) var(--space-14)">
        <Icon glyph={Download} size={15} tone="tx" />
        <Text size="md" tone="tx">{t(importedBannerKey(importedBanner.count), { count: formatCount(language, importedBanner.count), from: importedBanner.from })}</Text>
      </Stack>
    </Card>
  {/if}

  <Stack direction="row" gap={5} wrap align="start">
    <Stack direction="column" gap={2} basisCss="var(--size-380)">
      <Select bind:value={picked} label={t("mcp.agents.label")} groups={agentGroups} />
      <Stack direction="row" gap={2} align="center">
        <Stack direction="column" gap={0} grow>
          <SearchField bind:value={query} label={t("mcp.search.label")} placeholder={t("mcp.search.placeholder")} />
        </Stack>
        <Segmented label={t("mcp.filter.label")} options={filterOptions} value={mode} onselect={(next) => (mode = next as MCPFilterMode)} loose boxedLabels />
      </Stack>
      {#if agents === null}
        <Text tone="di">{daemonOnline ? t("mcp.loading") : t("mcp.offline")}</Text>
      {:else if !agents.ok}
        <Notice
          lead={failureLead(agents.failure, t)}
          detail={failureDetail(agents.failure, t)}
        />
      {:else if agents.items.length === 0}
        <Text tone="di">{t("mcp.agents.none")}</Text>
      {:else if registry === null}
        <Text tone="di">{t("mcp.loading")}</Text>
      {:else if !registry.ok}
        <Notice
          lead={failureLead(registry.failure, t)}
          detail={failureDetail(registry.failure, t)}
        />
      {:else if registryRows.length === 0}
        <Text tone="di">{t("mcp.servers.none")}</Text>
      {:else if visibleRows.length === 0}
        <Text tone="di">{t("mcp.servers.noMatch")}</Text>
      {/if}
      {#if pickedRead !== undefined && !pickedRead.ok}
        <Notice lead={failureLead(pickedRead.failure, t)} detail={failureDetail(pickedRead.failure, t)} />
      {/if}
      {@render selfRow()}
      {#each visibleRows as server (server.name)}
        {@render serverRow(server)}
      {/each}
    </Stack>

    <Stack direction="column" gap={3} grow paddingCss="0 0 var(--space-20)">
      {#if selectedServer !== undefined}
        {@render serverDetail(selectedServer)}
      {:else}
        {@render selfDetail()}
      {/if}
    </Stack>
  </Stack>
</Stack>

{#if dialog === "add"}
  <Dialog compact title={t("mcp.dialog.add")} closeLabel={t("mcp.dialog.close")} onclose={closeDialog}>
    <Stack direction="column" gap={3}>
      <Segmented label={t("mcp.add.kind")} options={addKindOptions} value={addKind} onselect={(kind) => (addKind = kind as AddKind)} />
      <TextField label={t("mcp.add.name")} placeholder={t("mcp.add.namePlaceholder")} bind:value={draftName} />
      {#if addKind === "stdio"}
        <TextField label={t("mcp.add.command")} placeholder={t("mcp.add.commandPlaceholder")} bind:value={draftCommand} />
        <TextField label={t("mcp.add.args")} placeholder={t("mcp.add.argsPlaceholder")} bind:value={draftArgs} />
      {:else}
        <TextField label={t("mcp.add.url")} placeholder={t("mcp.add.urlPlaceholder")} bind:value={draftUrl} />
      {/if}
      {#if writeFailure !== null}
        <Notice lead={failureLead(writeFailure, t)} detail={failureDetail(writeFailure, t)} />
      {/if}
      <Button
        variant="primary"
        size="sm"
        disabled={busy || draftName.trim() === "" || (addKind === "stdio" ? draftCommand.trim() === "" : draftUrl.trim() === "")}
        onclick={addServer}>{t("mcp.add.submit")}</Button
      >
    </Stack>
  </Dialog>
{:else if dialog === "import"}
  <Dialog compact title={t("mcp.import.title")} closeLabel={t("mcp.dialog.close")} onclose={closeDialog}>
    <Stack direction="column" gap={3}>
      <TextField label={t("mcp.import.from")} placeholder={t("mcp.import.fromPlaceholder")} bind:value={importFrom} />
      <Switch checked={importTrust} label={t("mcp.import.trust")} disabled={busy} onchange={(checked) => (importTrust = checked)} />
      {#if importNotice !== null && isTrackedImportNotice(importNotice)}
        {@const look = noticeLook(importNotice)}
        <Notice lead={t(look.key, look.params)} />
      {:else if writeFailure !== null}
        <Notice lead={failureLead(writeFailure, t)} detail={failureDetail(writeFailure, t)} />
      {/if}
      <Button variant="outline" size="sm" disabled={busy || importFrom.trim() === ""} onclick={() => importFile(importTrust)}>{t("mcp.import.submit")}</Button>
      {#if importNotice !== null && isTrackedImportNotice(importNotice)}
        <Button variant="outline" size="sm" disabled={busy} onclick={() => importFile(true)}>{t("mcp.import.trustConfirm")}</Button>
      {/if}
    </Stack>
  </Dialog>
{/if}
