<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Chip, RefreshCw, Switch } from "../lib/ui";
import type { MCPRegistryRow } from "../model/mcp";
import { compactCount, conditionOf, countedText, failedSentence, serverTitle } from "../model/mcpServers";
import { serverControl } from "../model/sessionMcp";
import type { SessionTools } from "../model/sessionTools.svelte";
import ServerMark from "./ServerMark.svelte";
import SessionToolLine from "./SessionToolLine.svelte";

interface Props {
  server: MCPRegistryRow;
  tools: SessionTools;
  frozen: boolean;
  onact: (change: Promise<boolean>) => void;
}

let { server, tools, frozen, onact }: Props = $props();

const { language, t } = useLocale();
const title = $derived(serverTitle(server));
const condition = $derived(conditionOf(server));
const available = $derived(!tools.off.has(server.name));
const controlKind = $derived(serverControl(server, tools.off, tools.asked));
const hint = $derived.by(() => {
  if (!available) {
    return t("mcp.session.cut");
  }
  if (condition === "connect") {
    return t("mcp.session.needsConnection");
  }
  if (condition === "failed") {
    return t(failedSentence(server));
  }
  if (condition === "onDemand") {
    return t("mcp.session.onDemand");
  }
  return server.weight === null
    ? t(`mcp.chip.${condition === "connected" ? "connected" : "pending"}`)
    : joinedClauses(
        [
          countedText("mcp.toolCount", server.weight.tools, language, t),
          t("mcp.rowTokens", { tokens: compactCount(language, server.weight.tokens, t) }),
        ],
        t,
      );
});
</script>

{#snippet mark()}
  <ServerMark icon={server.display?.icon ?? null} size={24} />
{/snippet}

{#snippet chip()}
  {#if condition === "failed"}
    <Chip tone="err" size="xs">{t("mcp.session.failed")}</Chip>
  {:else if condition === "onDemand"}
    <Chip tone="info" size="xs">{t("mcp.chip.onDemand")}</Chip>
  {/if}
{/snippet}

{#snippet control()}
  {#if controlKind === "asked"}
    <Chip tone="warn" size="xs">{t("mcp.chip.connect")}</Chip>
  {:else if controlKind === "connect"}
    <Button variant="outline" size="sm" disabled={frozen} label={t("mcp.session.connectServer", { server: title })} onclick={() => onact(tools.connect(server.name))}>{t("mcp.action.connect")}</Button>
  {:else if controlKind === "restart"}
    <Button variant="outline" size="sm" icon={RefreshCw} iconSize={12} disabled={frozen} label={t("mcp.session.restartServer", { server: title })} onclick={() => onact(tools.restart(server.name))}>{t("mcp.session.restart")}</Button>
  {:else}
    <Switch bind:checked={() => available, (wanted) => onact(tools.use(server.name, wanted))} label={title} disabled={frozen} />
  {/if}
{/snippet}

<SessionToolLine {title} {hint} fid={`session-tools-${server.name}`} {mark} {chip} {control} />
