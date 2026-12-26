<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dot, Plus, Stack, Tabs, Text } from "../lib/ui";
import { type BotPlace, botPlaceCall, botTokenLine } from "../model/agentBot";
import { type AgentValues, type AgentWriteFailure, refusalMessage } from "../model/agentFields";
import { type Gateway, gatewayLabel, replyLabel } from "../model/agentProfile";
import { type AgentStudio, setBotCall } from "../model/agentStudio";
import { writeAgent } from "../model/agentWrite";
import type { BotBench } from "../model/botBench.svelte";
import { brandRegistry } from "../model/brandRegistry";
import { whileBusy } from "../model/busy";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { settingsRoute } from "../model/registry";
import type { PluginCall } from "../verbs/call";
import BotAccessCard from "./BotAccessCard.svelte";
import BotApplicationCard from "./BotApplicationCard.svelte";
import BotCommandsCard from "./BotCommandsCard.svelte";
import BotLimitsCard from "./BotLimitsCard.svelte";
import BotPlacesCard from "./BotPlacesCard.svelte";
import BotPresenceCard from "./BotPresenceCard.svelte";
import BotProfileCard from "./BotProfileCard.svelte";
import BrandMark from "./BrandMark.svelte";
import TabState from "./TabState.svelte";

interface Props {
  bench: BotBench;
  name: string;
  values: AgentValues;
  gateways: Gateway[];
  checks: GatewayCheck[];
  studio: AgentStudio;
  online: boolean;
  onchange: (changes: Partial<AgentValues>) => void;
  onlinked: () => void;
}

let { bench, name, values, gateways, checks, studio, online, onchange, onlinked }: Props = $props();

const { language, t } = useLocale();
const registry = brandRegistry();
let sending = $state(false);
let refused = $state<{ gateway: string; name: string; failure: AgentWriteFailure } | null>(null);

const current = $derived(bench.gateway);
const bot = $derived(bench.bot);
const settings = $derived(bench.settings);
const problem = $derived(
  refused !== null && refused.gateway === current?.kind && refused.name === name
    ? refusalMessage(refused.failure, t)
    : null,
);
const titleOf = (kind: string): string => gatewayTitle(checks, kind, gatewayLabel(kind));
const tabs = $derived(gateways.map((gateway) => ({ id: gateway.kind, label: titleOf(gateway.kind) })));
const isLinked = (kind: string): boolean => gateways.some((gateway) => gateway.kind === kind && gateway.linked);
const knownPlaces = $derived<BotPlace[]>(
  (current?.conversations ?? []).map((conversation) => ({
    name: conversation,
    trigger: "",
    who: "",
    reply: replyLabel(values.reply, t),
    answers: values.reply !== "never",
  })),
);

async function send(gateway: string, call: PluginCall): Promise<boolean> {
  return whileBusy(
    (busy) => {
      sending = busy;
    },
    async () => {
      const agent = name;
      const outcome = await writeAgent(call, language);
      refused = outcome.ok ? null : { gateway, name: agent, failure: outcome };
      return outcome.ok;
    },
  );
}

async function link(gateway: string) {
  if (await send(gateway, setBotCall(name, gateway))) {
    onlinked();
  }
}

async function addPlace(gateway: string, place: string): Promise<boolean> {
  const added = await send(gateway, botPlaceCall(name, gateway, place));
  if (added) {
    await bench.reload();
  }
  return added;
}
</script>

{#snippet lead(kind: string)}
  <BrandMark name={kind} size="mini" />
{/snippet}

{#snippet trail(kind: string)}
  {#if isLinked(kind)}
    <Dot tone="ok" />
  {:else}
    <Text size="xs" tone="di" wrap="nowrap">{t("agents.bots.unlinked")}</Text>
  {/if}
{/snippet}

{#snippet places(kind: string, rows: readonly BotPlace[])}
  <BotPlacesCard
    places={rows}
    {values}
    adding={sending}
    {problem}
    onreply={(reply) => onchange({ reply })}
    onadd={studio.announced.has("placeBot") ? (place) => addPlace(kind, place) : null}
  />
{/snippet}

<Stack direction="column" grow>
  <Stack direction="row" align="center" gapCss="var(--space-4)" height="var(--size-46)" paddingCss="0 var(--space-14)" underlined>
    <Stack direction="row" align="center" scrollX grow>
      {#if current !== null}
        <Tabs id="agent-bots" label={t("agents.bots.tabsLabel")} variant="pill" {tabs} active={current.kind} onselect={bench.pick} {lead} {trail} />
      {/if}
    </Stack>
    <Button variant="ghost" size="sm" loose icon={Plus} iconSize={13} onclick={() => registry?.open(settingsRoute("passerelles"))}>{t("agents.bots.gateway")}</Button>
  </Stack>
  {#if current === null}
    <TabState message={t("agents.bots.none")} />
  {:else if !current.linked}
    <Stack direction="column" align="start" gapCss="var(--space-10)" paddingCss="var(--space-16)">
      <Text as="p" size="md" tone="mu">{t("agents.bots.unlinkedHint", { name, gateway: titleOf(current.kind) })}</Text>
      {#if studio.announced.has("setBot")}
        <Button variant="outline" size="sm" loose icon={Plus} iconSize={13} disabled={sending || !online} onclick={() => void link(current.kind)}>{t("agents.bots.link")}</Button>
      {:else}
        <Text as="p" size="sm" tone="di">{t("agents.bots.linkUnavailable")}</Text>
      {/if}
      {#if problem !== null}
        <Text as="p" size="sm" tone="err" role="alert" wrap="anywhere">{problem}</Text>
      {/if}
    </Stack>
  {:else if bot !== null && settings !== null}
    <Stack direction="row" align="start" wrap gapCss="var(--space-14)" paddingCss="var(--space-14) var(--space-16)">
      <Stack direction="column" grow basisCss="var(--size-300)" gapCss="var(--space-14)">
        {#if bot.profile !== null}
          <BotProfileCard profile={bot.profile} server={bot.server} {values} {settings} onchange={bench.change} />
        {/if}
        {#if bot.presence !== null}
          <BotPresenceCard presence={bot.presence} {settings} onchange={bench.change} />
        {/if}
        {#if bot.application !== null}
          <BotApplicationCard application={bot.application} tokenCommand={studio.announced.has("replaceToken") ? botTokenLine(studio, name, bot.gateway) : null} />
        {/if}
        {#if bot.access !== null}
          <BotAccessCard access={bot.access} {settings} onchange={bench.change} />
        {/if}
      </Stack>
      <Stack direction="column" grow basisCss="var(--size-300)" gapCss="var(--space-14)">
        {@render places(current.kind, bot.places)}
        {#if bot.commands !== null}
          <BotCommandsCard commands={bot.commands} />
        {/if}
        {#if bot.limits !== null}
          <BotLimitsCard limits={bot.limits} {settings} onchange={bench.change} />
        {/if}
      </Stack>
    </Stack>
  {:else if bench.failure !== null}
    <TabState failure={bench.failure} onretry={() => void bench.reload()} />
  {:else if bench.loading}
    <TabState message={t(online ? "agents.bots.loading" : "agents.offline")} />
  {:else}
    <Stack direction="column" gapCss="var(--space-14)" paddingCss="var(--space-14) var(--space-16)">
      <Text as="p" size="sm" tone="di">{t("agents.bots.unknownState")}</Text>
      {@render places(current.kind, knownPlaces)}
    </Stack>
  {/if}
</Stack>
