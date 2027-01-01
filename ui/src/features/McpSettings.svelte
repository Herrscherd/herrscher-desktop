<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Download, Icon, Notice, Plus, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import type { HealthSource } from "../model/health.svelte";
import type { MCPLoading } from "../model/mcp";
import { connectServer, setAgentUse, setDefaultUse, setDisabled, setToolRule } from "../model/mcpActions";
import { loadMCPBoard, type MCPBoard, undeclaredFiles } from "../model/mcpBoard";
import { loadingCall } from "../model/mcpPaths";
import { serverFigures, shownServer, turnWeight } from "../model/mcpServers";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { pluginAct } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import McpAddDialog from "./McpAddDialog.svelte";
import McpDiscoveredBanner from "./McpDiscoveredBanner.svelte";
import McpFigures from "./McpFigures.svelte";
import McpImportDialog from "./McpImportDialog.svelte";
import McpProviderFilesCard from "./McpProviderFilesCard.svelte";
import McpSelfDetail from "./McpSelfDetail.svelte";
import McpServerDetail, { type DetailCard } from "./McpServerDetail.svelte";
import McpServerList from "./McpServerList.svelte";
import SettingsPage from "./SettingsPage.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
const board = daemonResource(() => loadMCPBoard(health, language), { online: () => daemonOnline });
const write = new SettingsWrite(() => board.reload());
let chosen = $state<string | null>(null);
let dialog = $state<"add" | "import" | null>(null);
let imported = $state<{ from: string; count: number } | null>(null);
let refused = $state<{ card: DetailCard; text: string } | null>(null);
const frozen = $derived(!daemonOnline || write.busy !== null);
const discovered = $derived(
  board.value?.discovered.ok ? undeclaredFiles(board.value.discovered.value, board.value.registry) : [],
);

function select(key: string) {
  refused = null;
  chosen = key;
}

async function change(server: string, card: DetailCard, action: () => Promise<Failure | null>) {
  refused = null;
  chosen = server;
  await write.run(card, action);
  if (write.failure !== null && chosen === server) {
    refused = { card, text: failureText(write.failure, t) };
  }
}

function changeLoading(server: string, mode: MCPLoading) {
  if (board.value?.announced.has("loading")) {
    void change(server, "tools", () => pluginAct(loadingCall(server, mode), language));
  } else {
    refused = { card: "tools", text: t("mcp.unwritable.loading") };
  }
}

function weighedAgent(loaded: MCPBoard): string | null {
  return (loaded.agents.find((agent) => agent.isDefault) ?? loaded.agents[0])?.name ?? null;
}

function importedText({ count, from }: { count: number; from: string }): string {
  if (count === 0) {
    return t("mcp.imported.none", { from });
  }
  return t(count === 1 ? "mcp.imported.one" : "mcp.imported.many", { count, from });
}
</script>

<SettingsPage title={t("mcp.title")} description={t("mcp.intro")} introWidthCss="var(--size-620)" tight gapCss="var(--space-16)">
  {#snippet actions()}
    <Button size="sm" variant="outline" icon={Download} iconSize={13} disabled={!daemonOnline} onclick={() => { dialog = "import"; }}>{t("mcp.open.import")}</Button>
    <Button size="sm" variant="primary" icon={Plus} iconSize={13} disabled={!daemonOnline} onclick={() => { dialog = "add"; }}>{t("mcp.dialog.add")}</Button>
  {/snippet}
  <DaemonSection resource={board} loadingKey="mcp.loading" offlineKey="mcp.offline" staleKey="mcp.stale" lineSize="sm">
    {#snippet content(loaded)}
      {@const agent = weighedAgent(loaded)}
      {@const shown = shownServer(chosen, loaded.registry, loaded.self.kind === "present")}
      {@const server = loaded.registry.find((each) => each.name === shown)}
      <Stack direction="column" gap={3}>
        <McpFigures
          figures={serverFigures(loaded.registry, loaded.self)}
          {agent}
          weight={agent === null ? null : turnWeight(agent, loaded.registry, loaded.uses, loaded.self)}
        />
        {#if imported !== null}
          <Card row paddingCss="var(--space-10) var(--space-14)" gapCss="var(--space-12)">
            <Icon glyph={Download} size={15} tone="title" />
            <Text size="md" tone="title" role="status" wrap="anywhere">{importedText(imported)}</Text>
          </Card>
        {/if}
        {#if !loaded.discovered.ok}
          <Notice lead={t("mcp.discovered.failed", { reason: failureText(loaded.discovered.failure, t) })} />
        {:else if discovered.length > 0}
          <McpDiscoveredBanner files={discovered} onreview={() => { dialog = "import"; }} />
        {/if}
      </Stack>
      <Stack direction="row" gap={5} wrap align="start">
        <Stack direction="column" gapCss="var(--space-14)" basisCss="var(--size-380)">
          <McpServerList board={loaded} {shown} onselect={select} />
          {#if !loaded.providers.ok}
            <Notice lead={t("mcp.providers.failed", { reason: failureText(loaded.providers.failure, t) })} />
          {:else if loaded.providers.value.length > 0}
            <McpProviderFilesCard files={loaded.providers.value} />
          {/if}
        </Stack>
        <Stack direction="column" gap={3} grow basisCss="var(--size-320)" paddingCss="0 0 var(--space-20)">
          {#if server === undefined}
            <McpSelfDetail self={loaded.self} />
          {:else}
            {#key server.name}
              <McpServerDetail
                {server}
                board={loaded}
                {frozen}
                refusalOf={(card) => (refused?.card === card ? refused.text : null)}
                ondisabled={(disabled) => void change(server.name, "state", () => setDisabled(server.name, disabled, language))}
                onconnect={() => void change(server.name, "connect", () => connectServer(server.name, language))}
                onagent={(name, available) => void change(server.name, "available", () => setAgentUse(server.name, name, available, language))}
                ondefault={(available) => void change(server.name, "available", () => setDefaultUse(server.name, available, language))}
                onrule={(tool, rule) => void change(server.name, "tools", () => setToolRule(server.name, tool, rule, language))}
                onloading={(mode) => changeLoading(server.name, mode)}
              />
            {/key}
          {/if}
        </Stack>
      </Stack>
    {/snippet}
  </DaemonSection>
</SettingsPage>

{#if dialog === "add"}
  <McpAddDialog
    online={daemonOnline}
    reload={() => board.reload()}
    onadded={(name) => { select(name); dialog = null; }}
    onclose={() => { dialog = null; }}
  />
{:else if dialog === "import"}
  <McpImportDialog
    files={discovered}
    online={daemonOnline}
    reload={() => board.reload()}
    onimported={(from, count) => { imported = count === null ? null : { from, count }; dialog = null; }}
    onclose={() => { dialog = null; }}
  />
{/if}
