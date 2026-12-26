<script lang="ts">
import { useLocale } from "../i18n/context";
import { namedParts } from "../i18n/namedParts";
import {
  BubbleGlyph,
  Button,
  Check,
  Icon,
  LogoTile,
  Monogram,
  PanelSection,
  SidePanel,
  Stack,
  Switch,
  Text,
  TriangleAlert,
} from "../lib/ui";
import { type AgentBot, type BotEvent, botSetLine, flag } from "../model/agentBot";
import { slugAgentName } from "../model/agentName";
import { gatewayLabel } from "../model/agentProfile";
import type { AgentStudio } from "../model/agentStudio";
import type { BotBench } from "../model/botBench.svelte";
import { brandRegistry } from "../model/brandRegistry";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { settingsRoute } from "../model/registry";
import { clockOfDay, elapsedSince, shortDate, sinceText, startOfDay } from "../model/time";
import { callOf, displayLine } from "../verbs/call";
import { agentSetReply } from "../verbs/catalog";
import BotInvite from "./BotInvite.svelte";
import BotNote from "./BotNote.svelte";
import BotText from "./BotText.svelte";
import BrandMark from "./BrandMark.svelte";
import CommandFoot from "./CommandFoot.svelte";
import NamedSentence from "./NamedSentence.svelte";

interface Props {
  bench: BotBench;
  name: string;
  reply: string;
  checks: readonly GatewayCheck[];
  studio: AgentStudio;
  stacked: boolean;
}

let { bench, name, reply, checks, studio, stacked }: Props = $props();

const { language, t } = useLocale();
const registry = brandRegistry();
let inviteProblem = $state<string | null>(null);

const bot = $derived(bench.bot);
const gateway = $derived(bench.gateway);
const gatewayName = $derived(gateway === null ? "" : gatewayTitle(checks, gateway.kind, gatewayLabel(gateway.kind)));
const command = $derived(
  bot !== null && bench.writable
    ? botSetLine(studio, bot, name, bench.pending)
    : displayLine(callOf(agentSetReply, { name: slugAgentName(name), rule: reply })),
);

function connection(bot: AgentBot): string {
  if (!bot.active) {
    return t("agents.bots.off");
  }
  if (bot.connectedAt === null) {
    return t("agents.bots.disconnected");
  }
  const since = sinceText(bot.connectedAt, Date.now(), t);
  return bot.latencyMs === null
    ? t("agents.bots.connected", { since })
    : t("agents.bots.connectedLatency", { since, latency: bot.latencyMs });
}

function eventTime(event: BotEvent): string {
  const now = Date.now();
  if (event.at >= startOfDay(new Date(now))) {
    return clockOfDay(event.at, language);
  }
  return elapsedSince(event.at, now).unit === "yesterday"
    ? t("time.yesterday")
    : (shortDate(new Date(event.at).toISOString(), language) ?? "");
}
</script>

{#snippet header()}
  {#if gateway !== null}
    <LogoTile size={26}><BrandMark name={gateway.kind} size="mini" /></LogoTile>
    <Stack direction="column" grow>
      <Text size="md" weight={500} tone="fg" lineHeight="1.25" truncate>{bot === null || bot.handle === "" ? gatewayName : `@${bot.handle}`}</Text>
      <Text size="xs" tone="di" lineHeight="1.25" truncate>
        {bot !== null ? connection(bot) : t(gateway.linked ? "agents.bots.linkedState" : "agents.bots.unlinked")}
      </Text>
    </Stack>
    {#if bot !== null && bench.settings !== null}
      <Switch bind:checked={() => bench.settings?.active === "on", (on) => bench.change({ active: flag(on) })} label={t("agents.bots.activeLabel", { gateway: gatewayName, name })} />
    {/if}
  {/if}
{/snippet}

{#snippet foot()}<CommandFoot {command} />{/snippet}

<SidePanel label={t("agents.bots.sideLabel")} flush {stacked} fid="agent-side" header={header} footer={foot}>
  {#if bot !== null && bot.permissions.length > 0}
    <PanelSection title={t("agents.bots.permissions", { server: bot.server })} first>
      {#each bot.permissions as permission (permission.name)}
        <Stack direction="row" align="center" gapCss="var(--space-8)" minHeight="var(--size-26)">
          <Icon glyph={permission.granted ? Check : TriangleAlert} size={13} tone={permission.granted ? "sage" : "warn"} />
          <Text size="sm" tone={permission.granted ? "mu" : "fg"} grow>{permission.name}</Text>
        </Stack>
        {#if !permission.granted}
          <Stack direction="column" align="start" paddingCss="0 0 0 var(--size-21)">
            {#if permission.consequence !== ""}
              <Text as="p" size="caption" tone="di" lineHeight="1.45" paddingCss="var(--space-4) 0 var(--space-8)">{permission.consequence}</Text>
            {/if}
            <BotInvite framed url={bot.application?.inviteUrl ?? ""} label={t("agents.bots.reinvite")} onproblem={(message) => { inviteProblem = message; }} />
          </Stack>
        {/if}
      {/each}
      <BotNote message={inviteProblem} />
    </PanelSection>
  {/if}
  {#if bot !== null && bot.events.length > 0}
    <PanelSection title={t("agents.bots.journal")} tight first={bot.permissions.length === 0}>
      {#each bot.events as event, index (index)}
        <Stack direction="row" align="start" gapCss="var(--space-10)" paddingCss="var(--space-5) 0">
          <Text size="xs" tone="di" numeric width="var(--size-38)" lineHeight="var(--size-17)" wrap="nowrap">{eventTime(event)}</Text>
          <Text size="sm" tone="mu" grow lineHeight="1.4"><BotText parts={event.parts} /></Text>
        </Stack>
      {/each}
    </PanelSection>
  {/if}
  <PanelSection first={bot === null || (bot.permissions.length === 0 && bot.events.length === 0)}>
    <Stack direction="row" align="start" gapCss="var(--space-8)">
      <Monogram glyph={BubbleGlyph} glyphSize={12} size="bar" tone="avatar" title={t("agents.bots.agentless")} />
      <Text as="p" size="caption" tone="di" lineHeight="1.45">
        <NamedSentence parts={namedParts([t("agents.bots.agentlessPlace")], language, (place) => t("agents.bots.agentlessHint", { place }))}>
          {#snippet named(place)}<Button variant="plain" onclick={() => registry?.open(settingsRoute("bots"))}><Text size="caption" tone="mu" lineHeight="inherit">{place}</Text></Button>{/snippet}
        </NamedSentence>
      </Text>
    </Stack>
  </PanelSection>
</SidePanel>
