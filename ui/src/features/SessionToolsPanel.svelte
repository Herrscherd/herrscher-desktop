<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Button,
  ChevronRight,
  Icon,
  Inset,
  KeyRound,
  MessageBubble,
  Monogram,
  Notice,
  Separator,
  Server,
  SquarePlug,
  Stack,
  Switch,
  Text,
} from "../lib/ui";
import { failureText } from "../model/failure";
import { compactCount, countedText, selfName, serverTitle } from "../model/mcpServers";
import type { SessionTools } from "../model/sessionTools.svelte";
import AgentMonogram from "./AgentMonogram.svelte";
import DaemonSection from "./DaemonSection.svelte";
import ServerMark from "./ServerMark.svelte";
import SessionServerRow from "./SessionServerRow.svelte";
import SessionToolLine from "./SessionToolLine.svelte";

interface Props {
  tools: SessionTools;
  asker: string;
  onmanage: () => void;
  onagent: (agent: string) => void;
}

let { tools, asker, onmanage, onagent }: Props = $props();

const { language, t } = useLocale();
let selfRefused = $state(false);
const frozen = $derived(!tools.online || tools.write.busy !== null);
const agent = $derived(tools.owner?.agent ?? "");
const agentColor = $derived(tools.facts.value?.agents.find(({ name }) => name === agent)?.color ?? "");
const wantedAction = $derived(tools.session.mcp?.wanted?.action ?? "");
const refusal = $derived.by(() => {
  if (tools.write.failure !== null) {
    return failureText(tools.write.failure, t);
  }
  return selfRefused ? t("mcp.unwritable.selfSession") : null;
});

function askedText(server: string): string {
  return wantedAction === ""
    ? t("mcp.session.wantedServer", { who: asker, server })
    : t("mcp.session.wanted", { who: asker, action: wantedAction, server });
}

function act(change: Promise<boolean>) {
  selfRefused = false;
  void change;
}

function refuseSelf() {
  tools.write.failure = null;
  selfRefused = true;
}
</script>

<Stack direction="row" align="center" gapCss="var(--space-8)" minHeight="var(--size-34)" paddingCss="0 var(--space-10)" fid="session-tools-head">
  <Icon glyph={SquarePlug} size={14} tone="mu" />
  <Text size="md" weight={500} tone="fg" truncate grow>{t("mcp.session.title")}</Text>
  {#if tools.tokens !== null && tools.tokens > 0}
    <Text size="xs" tone="di" numeric wrap="nowrap">{t("mcp.rowTokens", { tokens: compactCount(language, tools.tokens, t) })}</Text>
  {/if}
</Stack>
{#if tools.owner !== null}
  <Stack direction="row" align="center" gapCss="var(--space-8)" height="var(--space-28)" paddingCss="0 var(--space-10)">
    {#if agent === ""}
      <Monogram glyph={MessageBubble} glyphSize={10} size="sm" tone="avatar" title={t("mcp.available.defaults")} />
    {:else}
      <AgentMonogram name={agent} color={agentColor} size={16} title={agent} />
    {/if}
    <Text size="caption" tone="mu" truncate grow fid="session-tools-source">{agent === "" ? t("mcp.session.fromDefaults") : t("mcp.session.fromAgent", { agent })}</Text>
    <Button variant="plain" size="sm" label={t("mcp.session.changeSource")} onclick={() => onagent(agent)}><Text size="caption" tone="di">{t("mcp.session.change")}</Text></Button>
  </Stack>
{/if}
<DaemonSection resource={tools.facts} loadingKey="mcp.loading" offlineKey="mcp.offline" staleKey="mcp.stale" paddingCss="var(--space-4) var(--space-10)" lineSize="sm">
  {#snippet content()}
    {#if tools.asked !== null}
      {@const asked = tools.asked}
      <Stack marginCss="var(--space-2) var(--space-4) var(--space-6)">
        <Inset tone="request" fid="session-tools-wanted">
          <Icon glyph={KeyRound} size={14} tone="warn" />
          <Text size="sm" lineHeight="1.4" grow>{askedText(serverTitle(asked))}</Text>
          <Button variant="primary" size="sm" disabled={frozen} onclick={() => act(tools.connect(asked.name))}>{t("mcp.action.connect")}</Button>
        </Inset>
      </Stack>
    {/if}
    {#if tools.set !== null}
      {@const { self, servers } = tools.set}
      {#if self !== null}
        <SessionToolLine
          fid="session-tools-herrscher"
          title={selfName}
          hint={joinedClauses([countedText("mcp.toolCount", self.tools, language, t), t("mcp.session.builtin")], t)}
        >
          {#snippet mark()}
            <ServerMark icon={null} glyph={Server} ink="var(--sage)" size={24} />
          {/snippet}
          {#snippet control()}
            <Switch bind:checked={() => true, refuseSelf} label={selfName} disabled={frozen} />
          {/snippet}
        </SessionToolLine>
      {/if}
      {#each servers as server (server.name)}
        <SessionServerRow {server} {tools} {frozen} onact={act} />
      {/each}
      {#if self === null && servers.length === 0}
        <Stack paddingCss="var(--space-4) var(--space-10)">
          <Text as="p" size="sm" tone="di">{t("mcp.session.none")}</Text>
        </Stack>
      {/if}
      {#if !tools.cutsAnnounced && servers.length > 0}
        <Stack paddingCss="var(--space-4) var(--space-10)">
          <Text as="p" size="xs" tone="di">{t("mcp.session.cutsUnknown")}</Text>
        </Stack>
      {/if}
    {/if}
  {/snippet}
</DaemonSection>
{#if refusal !== null}
  <Stack paddingCss="var(--space-4)">
    <Notice lead={refusal} />
  </Stack>
{/if}
<Stack marginCss="var(--space-6) var(--space-4)">
  <Separator />
</Stack>
<Stack direction="row" align="center" gapCss="var(--space-8)" minHeight="var(--space-32)" paddingCss="0 var(--space-10)">
  <Text size="sm" tone="di" grow fid="session-tools-foot">{t("mcp.session.scope")}</Text>
  <Button variant="plain" size="sm" iconEnd={ChevronRight} iconEndSize={12} iconEndTone="info-soft" gap={4} onclick={onmanage}><Text size="sm" tone="info-soft" wrap="nowrap">{t("mcp.session.manage")}</Text></Button>
</Stack>
