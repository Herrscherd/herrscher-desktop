<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Notice, Stack, Text } from "../lib/ui";
import { type AgentProfile, replyLabel } from "../model/agentProfile";
import type { AgentOption } from "../model/agents";
import { linkedGateways, loadBots } from "../model/bots";
import { loadAgents, loadModels } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { daemonStudio } from "../model/daemonStudio.svelte";
import { failureDetail, failureLead } from "../model/failure";
import type { HealthSource } from "../model/health.svelte";
import AgentMonogram from "./AgentMonogram.svelte";
import BotSettingsCard from "./BotSettingsCard.svelte";
import DaemonSection from "./DaemonSection.svelte";
import NewAgent from "./NewAgent.svelte";
import SettingsPage from "./SettingsPage.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
const bots = daemonResource(() => loadBots(language).then(readingOfListing), { online: () => daemonOnline });
const models = daemonResource(() => loadModels(language).then(readingOfListing), { online: () => daemonOnline });
const daemon = daemonStudio(language, () => daemonOnline);
let creation = $state<AgentOption[] | null>(null);
let creationFailure = $state<Failure | null>(null);

const columns = $derived<DataColumn[]>([
  { key: "bot", label: t("bots.col.bot") },
  { key: "model", label: t("bots.col.model"), width: "26%" },
  { key: "reply", label: t("bots.col.reply"), width: "var(--size-200)" },
]);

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
    void bots.reload();
  }
}

function replyText(profile: AgentProfile): string {
  return replyLabel(profile.reply, t);
}

function modelText(profile: AgentProfile): string {
  const model = profile.model === "" ? t("bots.detail.empty") : profile.model;
  return profile.account === "" ? model : `${model} · ${profile.account}`;
}
</script>

{#snippet botCell(profile: AgentProfile)}
  <Stack direction="row" gap={3} align="center">
    <AgentMonogram name={profile.name} color={profile.color} avatar={profile.avatar} />
    <Stack direction="column" gap={1}>
      <Stack direction="row" gap={2} align="center">
        <Text weight={500} tone="fg">{profile.name}</Text>
        <Chip tone="ok">{t("bots.linked")}</Chip>
      </Stack>
      <Text size="xs" tone="di" truncate>{linkedGateways(profile).join(", ")}</Text>
    </Stack>
  </Stack>
{/snippet}

{#snippet cell(profile: AgentProfile, key: string)}
  {#if key === "bot"}
    {@render botCell(profile)}
  {:else if key === "model"}
    <Text size="sm" tone="mu" truncate>{modelText(profile)}</Text>
  {:else}
    <Text size="sm" tone="mu" truncate>{replyText(profile)}</Text>
  {/if}
{/snippet}

<SettingsPage title={t("bots.title")} description={t("bots.intro")}>
  {#snippet actions()}
    <Button variant="primary" size="sm" disabled={!daemonOnline} onclick={openCreation}>{t("bots.create")}</Button>
  {/snippet}
  {#if creationFailure !== null}
    <Notice lead={failureLead(creationFailure, t)} detail={failureDetail(creationFailure, t)} />
  {/if}
  <DaemonSection
    resource={bots}
    loadingKey="bots.loading"
    offlineKey="bots.offline"
    staleKey="daemon.stale"
    emptyKey="bots.none"
    isEmpty={(items) => items.length === 0}
    emptyReplacesContent
  >
    {#snippet content(items)}
      <Card label={t("bots.tableLabel")} bare>
        <DataTable
          label={t("bots.tableLabel")}
          {columns}
          rows={items}
          rowKey={(profile) => profile.name}
          compactMaxWidth={640}
          rowHeight={52}
          {cell}
        />
      </Card>
      {#each items as profile (profile.name)}
        <BotSettingsCard {profile} models={models.value ?? []} onsaved={() => void bots.reload()} />
      {/each}
    {/snippet}
  </DaemonSection>
</SettingsPage>

{#if creation !== null}
  <NewAgent agents={creation} studio={daemon.current} online={daemonOnline} onclose={closeCreation} {health} />
{/if}
