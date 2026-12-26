<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { ActionMenu, Button, Card, Chip, DashedNote, type DataColumn, DataTable, LogoTile, type MenuAction, Notice, Plus, RowPick, Stack, Text } from "../lib/ui";
import { type AccountIdentities, loadAccountIdentities } from "../model/accountIdentity";
import { type AgentWriteFailure, refusalMessage } from "../model/agentFields";
import { gatewayLabel } from "../model/agentProfile";
import { bareStudio } from "../model/agentStudio";
import type { AgentOption } from "../model/agents";
import { writeAgent } from "../model/agentWrite";
import { type BotBoard, loadBotBoard } from "../model/botBoard";
import { botKey, botName, botRulesCall, type ListedBot } from "../model/botList";
import { loadAgents, loadModels } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { plainCount } from "../model/galleryText";
import { gatewayTitle } from "../model/gateways";
import { modelLabelOf } from "../model/models";
import { nativeRoute } from "../model/registry";
import BotDuoCard from "./BotDuoCard.svelte";
import BotSettingsCard from "./BotSettingsCard.svelte";
import BrandMark from "./BrandMark.svelte";
import DaemonSection from "./DaemonSection.svelte";
import NewAgent from "./NewAgent.svelte";
import SettingsPage from "./SettingsPage.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

let { daemonOnline, health, ondraft, registry }: Pick<SettingsPageProps, "daemonOnline" | "health" | "ondraft" | "registry"> = $props();

const { language, t } = useLocale();
const online = () => daemonOnline;
const board = daemonResource(() => loadBotBoard(language), { online });
const models = daemonResource(() => loadModels(language).then(readingOfListing), { online });
const identities = daemonResource<AccountIdentities>(async () => ({ ok: true, value: await loadAccountIdentities(language) }), { online });
let picked = $state<string | null>(null);
let creation = $state<AgentOption[] | null>(null);
let creationFailure = $state<Failure | null>(null);
let refused = $state<{ bot: string; failure: AgentWriteFailure | null } | null>(null);

const columns = $derived<DataColumn[]>([
  { key: "bot", label: t("bots.col.bot"), labelInset: "calc(var(--space-14) + var(--space-40))" },
  { key: "model", label: t("bots.col.model"), width: "var(--size-162)", hideWhenCompact: true },
  { key: "week", label: t("bots.col.week"), width: "calc(var(--size-104) + var(--space-2))", align: "end", labelInset: "var(--space-8)", hideWhenCompact: true },
  { key: "actions", label: "", width: "var(--size-40)" },
]);

const gatewayName = (kind: string): string => gatewayTitle(health.gatewayChecks, kind, gatewayLabel(kind));
const placeOf = (bot: ListedBot): string => (bot.place === "" ? gatewayName(bot.gateway) : bot.place);
const pickedOf = (bots: readonly ListedBot[]): ListedBot | null => bots.find((bot) => botKey(bot) === picked) ?? bots[0] ?? null;

async function openCreation() {
  const listed = readingOfListing(await loadAgents(language));
  creationFailure = listed.ok ? null : listed.failure;
  if (listed.ok) {
    creation = listed.value;
  }
}

function closeCreation(created: string | null) {
  creation = null;
  if (created !== null) {
    void board.reload();
  }
}

function weekText(bot: ListedBot): string {
  if (bot.pending > 0) {
    return t("bots.week.pending", { count: plainCount(bot.pending, language) });
  }
  return bot.answers === null ? "" : t(bot.answers === 1 ? "bots.week.answers.one" : "bots.week.answers.many", { count: plainCount(bot.answers, language) });
}

async function setActive(bot: ListedBot, writable: boolean) {
  const key = botKey(bot);
  if (!writable) {
    refused = { bot: key, failure: null };
    return;
  }
  const outcome = await writeAgent(botRulesCall(bot, { active: bot.active ? "off" : "on" }), language);
  refused = outcome.ok ? null : { bot: key, failure: outcome };
  if (outcome.ok) {
    await board.reload();
  }
}

function actionsOf(bot: ListedBot, writable: boolean): MenuAction[] {
  return [
    { label: t("bots.action.open"), onselect: () => registry.open(nativeRoute("agents")) },
    { label: t(bot.active ? "bots.action.pause" : "bots.action.resume"), disabled: !daemonOnline, onselect: () => void setActive(bot, writable) },
  ];
}

const refusedBot = $derived(board.value?.bots.find((bot) => botKey(bot) === refused?.bot) ?? null);
const refusal = $derived(refused?.failure === null ? t("agents.bots.unwritable") : refused === null ? null : refusalMessage(refused.failure, t));
</script>

{#snippet botCell(bot: ListedBot)}
  <Stack direction="row" gapCss="var(--space-12)" align="center">
    <LogoTile brand={registry.brandMark(bot.gateway)}><BrandMark name={bot.gateway} size="mini" /></LogoTile>
    <Stack direction="column" grow minWidthCss="0">
      <Stack direction="row" wrap gapCss="var(--space-2) var(--space-8)" align="center">
        <RowPick label={botName(bot)} pressed={picked === botKey(bot)} onclick={() => { picked = botKey(bot); }}>
          <Text size="base" weight={500} tone="fg" truncate>{botName(bot)}</Text>
        </RowPick>
        {#if bot.validated}
          <Chip tone="warn">{t("bots.chip.validated")}</Chip>
        {:else if bot.active}
          <Chip tone="ok">{t("bots.linked")}</Chip>
        {:else}
          <Chip>{t("bots.chip.paused")}</Chip>
        {/if}
        {#if bot.readOnly}
          <Chip>{t("bots.chip.readOnly")}</Chip>
        {/if}
      </Stack>
      <Text fontSize="var(--fs-11-5)" tone="di" wrap="words" paddingCss="var(--space-1) 0 0">{placeOf(bot)}</Text>
    </Stack>
  </Stack>
{/snippet}

{#snippet content(shown: BotBoard)}
  {@const bot = pickedOf(shown.bots)}
  <Stack direction="column" gapCss="var(--space-22)">
    {#if bot !== null}
      <Card fid="bot-table" label={t("bots.tableLabel")} bare clip>
        <DataTable
          label={t("bots.tableLabel")}
          {columns}
          rows={shown.bots}
          rowKey={botKey}
          selectedKey={botKey(bot)}
          compactMaxWidth={520}
          rowHeight={53}
          head="tinted"
        >
          {#snippet cell(row, key)}
            {#if key === "bot"}
              {@render botCell(row)}
            {:else if key === "model"}
              <Stack direction="row" gapCss="var(--space-4)" align="center" paddingCss="0 0 0 var(--space-2)">
                <BrandMark name={row.vendor} size="logo" />
                <Text size="sm" tone="mu" truncate>{modelLabelOf(models.value ?? [], row.vendor, row.model) || t("bots.detail.empty")}</Text>
              </Stack>
            {:else if key === "week"}
              <Stack direction="row" justify="end"><Text size="xs" tone="di" numeric>{weekText(row)}</Text></Stack>
            {:else}
              <ActionMenu label={t("bots.actions", { name: botName(row) })} actions={actionsOf(row, shown.studio.announced.has("writeBot"))} size="sm" glyphSize={14} fixed />
            {/if}
          {/snippet}
        </DataTable>
      </Card>
      {#if refusal !== null && refusedBot !== null}
        <Notice lead={t("bots.actionRefused", { name: botName(refusedBot) })} detail={refusal} />
      {/if}
      {#key botKey(bot)}
        <BotSettingsCard
          {bot}
          gateway={gatewayName(bot.gateway)}
          studio={shown.studio}
          models={models.value ?? []}
          logins={identities.value?.logins ?? []}
          {daemonOnline}
          onsaved={board.reload}
          ontry={() => ondraft({ agent: bot.agent })}
        />
      {/key}
    {:else}
      <DashedNote>{t("bots.none")}</DashedNote>
    {/if}
    <BotDuoCard board={shown} models={models.value ?? []} {daemonOnline} onsaved={board.reload} />
  </Stack>
{/snippet}

<SettingsPage title={t("bots.title")} description={t("bots.intro")} gapCss="var(--space-16)">
  {#snippet actions()}
    <Button variant="primary" size="sm" loose icon={Plus} iconSize={13} disabled={!daemonOnline} onclick={openCreation}>{t("bots.create")}</Button>
  {/snippet}
  {#if creationFailure !== null}
    <Notice lead={failureLead(creationFailure, t)} detail={failureDetail(creationFailure, t)} />
  {/if}
  <DaemonSection
    resource={board}
    loadingKey="bots.loading"
    offlineKey="bots.offline"
    staleKey="daemon.stale"
    {content}
  />
</SettingsPage>

{#if creation !== null}
  <NewAgent agents={creation} studio={board.value?.studio ?? bareStudio} online={daemonOnline} onclose={closeCreation} {health} />
{/if}
