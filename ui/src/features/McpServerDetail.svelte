<script lang="ts">
import { useLocale } from "../i18n/context";
import { Globe, Icon, IconButton, Notice, Power, ScrollText, Stack, Terminal, Text } from "../lib/ui";
import { type MCPLoading, type MCPRegistryRow, type MCPRuleWord, originText } from "../model/mcp";
import type { MCPBoard } from "../model/mcpBoard";
import { conditionOf, failureTrace, isRemote, offersConnection, serverAddress, serverTitle, serverTokens } from "../model/mcpServers";
import McpAvailabilityCard from "./McpAvailabilityCard.svelte";
import McpConditionChip from "./McpConditionChip.svelte";
import McpConnectCard from "./McpConnectCard.svelte";
import McpJournalDialog from "./McpJournalDialog.svelte";
import McpToolsCard from "./McpToolsCard.svelte";
import ServerMark from "./ServerMark.svelte";
import SettingsRefusal from "./SettingsRefusal.svelte";

export type DetailCard = "state" | "connect" | "available" | "tools";

interface Props {
  server: MCPRegistryRow;
  board: MCPBoard;
  frozen: boolean;
  refusalOf: (card: DetailCard) => string | null;
  ondisabled: (disabled: boolean) => void;
  onconnect: () => void;
  onagent: (agent: string, available: boolean) => void;
  ondefault: (available: boolean) => void;
  onrule: (tool: string, rule: MCPRuleWord) => void;
  onloading: (mode: MCPLoading) => void;
}

let { server, board, frozen, refusalOf, ondisabled, onconnect, onagent, ondefault, onrule, onloading }: Props = $props();

const { t } = useLocale();
let journalOpen = $state(false);
const condition = $derived(conditionOf(server));
const trace = $derived(failureTrace(server));
const disabled = $derived(condition === "disabled");
</script>

<Stack direction="column" gap={3}>
  <Stack direction="row" gap={3} align="center" fid="mcp-detail">
    <ServerMark icon={server.display?.icon ?? null} size={40} />
    <Stack direction="column" grow>
      <Stack direction="row" gap={2} align="center">
        <Text as="h2" size="subhead" weight={600} tone="fg" truncate>{serverTitle(server)}</Text>
        <McpConditionChip {condition} tools={server.weight?.tools ?? null} />
      </Stack>
      <Stack direction="row" gap={2} align="center" wrap>
        <Icon glyph={isRemote(server) ? Globe : Terminal} size={12} tone="di" />
        <Text size="caption" tone="di" mono truncate>{serverAddress(server)}</Text>
        <Text size="sm" tone="di">{server.display?.catalog ? t("mcp.origin.catalog") : originText(server, t)}</Text>
      </Stack>
    </Stack>
    <IconButton glyph={ScrollText} label={t("mcp.action.journal")} size="sm" glyphSize={15} onclick={() => { journalOpen = true; }} />
    <IconButton glyph={Power} label={t(disabled ? "mcp.action.enable" : "mcp.action.disable")} size="sm" glyphSize={15} disabled={frozen} onclick={() => ondisabled(!disabled)} />
  </Stack>
  <SettingsRefusal refusal={refusalOf("state")} />
  {#if condition === "failed"}
    <Notice lead={t("mcp.startFailed")} detail={trace || t("mcp.journal.empty")} />
  {/if}
  {#if offersConnection(server)}
    <McpConnectCard {frozen} {onconnect} />
    <SettingsRefusal refusal={refusalOf("connect")} />
  {/if}
  <McpAvailabilityCard {server} {board} {frozen} refusal={refusalOf("available")} {onagent} {ondefault} />
  <McpToolsCard {server} tokens={serverTokens(server, board.uses)} {frozen} refusal={refusalOf("tools")} {onrule} {onloading} />
</Stack>

{#if journalOpen}
  <McpJournalDialog {trace} onclose={() => { journalOpen = false; }} />
{/if}
