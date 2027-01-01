<script lang="ts">
import { useLocale } from "../i18n/context";
import { DashedNote, Globe, SearchField, Segmented, Server, Stack, Terminal } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import type { MCPRegistryRow } from "../model/mcp";
import type { MCPBoard } from "../model/mcpBoard";
import {
  agentHas,
  conditionOf,
  isRemote,
  listedServers,
  type MCPFilterMode,
  selfKey,
  selfListed,
  selfName,
  serverAccess,
  serverTitle,
  serverTokens,
  usesKnown,
} from "../model/mcpServers";
import McpConditionChip from "./McpConditionChip.svelte";
import McpServerRow from "./McpServerRow.svelte";
import ServerMark from "./ServerMark.svelte";

interface Props {
  board: MCPBoard;
  shown: string;
  onselect: (key: string) => void;
}

let { board, shown, onselect }: Props = $props();

const { t } = useLocale();
let query = $state("");
let mode = $state<MCPFilterMode>("all");
const listed = $derived(listedServers(board.registry, query, mode));
const self = $derived(board.self.kind === "present" && selfListed(query, mode) ? board.self.facts : null);
const complete = $derived(usesKnown(board.uses, board.agents.map((agent) => agent.name)));
const filters = $derived([
  { value: "all" as const, label: t("mcp.filter.all") },
  { value: "attention" as const, label: t("mcp.filter.attention") },
]);

function usersOf(server: MCPRegistryRow) {
  const agents = board.agents.filter((agent) => agentHas(board.uses, agent.name, server.name));
  return server.defaultUse || agents.length > 0 || complete ? { withoutAgent: server.defaultUse, agents } : null;
}

function selfUsers(names: readonly string[], withoutAgent: boolean) {
  const agents: AgentOption[] = board.agents.filter((agent) => names.includes(agent.name));
  return withoutAgent || agents.length > 0 ? { withoutAgent, agents } : null;
}
</script>

<Stack direction="column" gapCss="var(--space-2)">
  <Stack direction="row" gap={2} align="center" height="var(--size-30)" paddingCss="0 var(--space-4)" fid="mcp-filter">
    <Stack direction="column" grow>
      <SearchField bind:value={query} iconSize={13} label={t("mcp.search.label")} placeholder={t("mcp.search.placeholder")} />
    </Stack>
    <Segmented label={t("mcp.filter.label")} options={filters} value={mode} onselect={(next) => { mode = next; }} />
  </Stack>
  {#if self !== null}
    <McpServerRow
      title={selfName}
      access={t("mcp.self.builtin")}
      accessGlyph={Terminal}
      active={shown === selfKey}
      users={selfUsers(self.agents, self.defaultUse)}
      tokens={self.tokens}
      onclick={() => onselect(selfKey)}
    >
      {#snippet mark()}<ServerMark icon={null} glyph={Server} ink="var(--sage)" size={28} />{/snippet}
      {#snippet chip()}<McpConditionChip condition={self.enabled ? "ready" : "disabled"} tools={self.tools} leading="tight" />{/snippet}
    </McpServerRow>
  {/if}
  {#each listed as server (server.name)}
    <McpServerRow
      title={serverTitle(server)}
      access={serverAccess(server, t("mcp.oauth"))}
      accessGlyph={isRemote(server) ? Globe : Terminal}
      active={shown === server.name}
      users={usersOf(server)}
      tokens={serverTokens(server, board.uses)}
      onclick={() => onselect(server.name)}
    >
      {#snippet mark()}<ServerMark icon={server.display?.icon ?? null} size={28} />{/snippet}
      {#snippet chip()}<McpConditionChip condition={conditionOf(server)} tools={server.weight?.tools ?? null} leading="tight" />{/snippet}
    </McpServerRow>
  {/each}
  {#if board.registry.length === 0}
    <DashedNote>{t("mcp.servers.none")}</DashedNote>
  {:else if listed.length === 0 && self === null}
    <DashedNote>{t("mcp.servers.noMatch")}</DashedNote>
  {/if}
</Stack>
