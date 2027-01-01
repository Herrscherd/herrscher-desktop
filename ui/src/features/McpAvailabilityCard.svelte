<script lang="ts">
import { joinedClauses, joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Card, Icon, MessageBubble, Monogram, Stack, Switch, Text, UsersGlyph } from "../lib/ui";
import { isKnownReading, type MCPRegistryRow } from "../model/mcp";
import { availabilityView } from "../model/mcpAvailability";
import type { MCPBoard } from "../model/mcpBoard";
import { agentHas, countedText, serverTitle } from "../model/mcpServers";
import AgentMonogram from "./AgentMonogram.svelte";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  server: MCPRegistryRow;
  board: MCPBoard;
  frozen: boolean;
  refusal: string | null;
  onagent: (agent: string, available: boolean) => void;
  ondefault: (available: boolean) => void;
}

let { server, board, frozen, refusal, onagent, ondefault }: Props = $props();

const { language, t } = useLocale();
let expanded = $state(false);
const names = $derived(board.agents.map((agent) => agent.name));
const has = $derived((agent: string) => agentHas(board.uses, agent, server.name));
const view = $derived(availabilityView(names, has, expanded));
const count = $derived(names.filter(has).length + (server.defaultUse ? 1 : 0));
const colors = $derived(new Map(board.agents.map((agent) => [agent.name, agent.color])));
const title = $derived(serverTitle(server));

function callsText(agent: string): string {
  if (!isKnownReading(board.uses.get(agent))) {
    return t("mcp.state.unreadable");
  }
  const calls = server.calls.find((each) => each.agent === agent);
  if (calls === undefined) {
    return "";
  }
  if (calls.total === 0) {
    return t("mcp.calls.never");
  }
  return calls.week === 0
    ? t("mcp.calls.idle")
    : joinedClauses(
        [
          countedText("mcp.calls.week", calls.week, language, t),
          calls.topTool === "" ? "" : t("mcp.calls.mostly", { tool: calls.topTool }),
        ],
        t,
      );
}
</script>

<Card bare clip fid="mcp-available">
  {#snippet header()}
    <Text size="md" weight={500} tone="fg" grow>{t("mcp.available.title")}</Text>
    <Text size="xs" tone="di" weight={400} numeric>{t("mcp.available.count", { count, total: names.length + 1 })}</Text>
  {/snippet}
  <Stack direction="column">
    <Stack direction="row" gap={3} align="center" minHeight="var(--size-46)" paddingCss="var(--space-6) var(--space-14)" divided>
      <Monogram glyph={MessageBubble} glyphSize={13} size="row" tone="avatar" />
      <Stack direction="column" grow>
        <Text size="md" tone="tx" leading="tight">{t("mcp.available.defaults")}</Text>
        <Text size="caption" tone="di" leading="tight">{t("mcp.available.defaultsHint")}</Text>
      </Stack>
      <Switch
        checked={server.defaultUse}
        label={t("mcp.available.for", { server: title, agent: t("mcp.available.defaults") })}
        disabled={frozen}
        onchange={ondefault}
      />
    </Stack>
    {#each view.visible as agent (agent)}
      {@const hint = callsText(agent)}
      <Stack direction="row" gap={3} align="center" minHeight="var(--size-46)" paddingCss="var(--space-6) var(--space-14)" divided>
        <AgentMonogram name={agent} color={colors.get(agent) ?? ""} size={22} letterSize="medium" />
        <Stack direction="column" grow>
          <Text size="md" tone="tx" leading="tight" truncate>{agent}</Text>
          {#if hint !== ""}
            <Text size="caption" tone="di" leading="tight">{hint}</Text>
          {/if}
        </Stack>
        <Switch
          checked={has(agent)}
          label={t("mcp.available.for", { server: title, agent })}
          disabled={frozen || !isKnownReading(board.uses.get(agent))}
          onchange={(available) => onagent(agent, available)}
        />
      </Stack>
    {/each}
    {#if view.withheld.length > 0}
      <Stack direction="row" gap={2} align="center" height="var(--space-32)" paddingCss="0 var(--space-14)" divided>
        <Icon glyph={UsersGlyph} size={12} tone="di" />
        <Text size="caption" tone="di" truncate grow>{t(view.withheld.length === 1 ? "mcp.available.missing.one" : "mcp.available.missing.many", { names: joinedNames(view.withheld, language) })}</Text>
        <Button variant="plain" size="sm" onclick={() => { expanded = true; }}><Text size="caption" tone="title">{t("mcp.available.showAll")}</Text></Button>
      </Stack>
    {/if}
  </Stack>
  <SettingsRefusal {refusal} />
</Card>
