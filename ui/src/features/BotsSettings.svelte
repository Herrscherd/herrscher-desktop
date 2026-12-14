<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Chip, type DataColumn, DataTable, Monogram, Notice, SettingRow, Stack, Text } from "../lib/ui";
import { type AgentProfile, replyKey } from "../model/agentProfile";
import { linkedGateways, loadBots } from "../model/bots";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let bots = $state<Listing<AgentProfile> | null>(null);
let lastRead = $state<number | null>(null);
const startRead = latestRequests();

const columns = $derived<DataColumn[]>([
  { key: "bot", label: t("bots.col.bot"), width: "40%" },
  { key: "model", label: t("bots.col.model"), width: "30%" },
  { key: "reply", label: t("bots.col.reply"), width: "30%" },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

async function load() {
  await applyLatest(
    startRead,
    () => loadBots(language),
    (next) => {
      bots = next;
      if (next.ok) {
        lastRead = Date.now();
      }
    },
  );
}

function replyText(profile: AgentProfile): string {
  const key = replyKey(profile.reply);
  return key === null ? profile.reply : t(key);
}

function modelText(profile: AgentProfile): string {
  const model = profile.model === "" ? t("bots.detail.empty") : profile.model;
  return profile.account === "" ? model : `${model} · ${profile.account}`;
}
</script>

{#snippet botCell(profile: AgentProfile)}
  <Stack direction="row" gap={3} align="center">
    <Monogram letter={profile.name.charAt(0).toLocaleUpperCase(language)} size="md" tone="tile" />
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

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("bots.title")}</Text>
    <Text size="md" tone="mu" width="min(560px, 100%)">{t("bots.intro")}</Text>
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("bots.stale")} />
  {/if}

  {#if bots === null}
    <Text tone="di">{daemonOnline ? t("bots.loading") : t("bots.offline")}</Text>
  {:else if !bots.ok}
    <Notice
      lead={t(`failure.${bots.failure.code}`)}
      detail={bots.failure.detail === "" ? t("daemon.noDetail") : bots.failure.detail}
    />
  {:else if bots.items.length === 0}
    <Text tone="di">{t("bots.none")}</Text>
  {:else}
    <Card label={t("bots.tableLabel")} bare>
      <DataTable
        label={t("bots.tableLabel")}
        {columns}
        rows={bots.items}
        rowKey={(profile) => profile.name}
        compactMaxWidth={640}
        rowHeight={44}
        {cell}
      />
    </Card>
    {#each bots.items as profile (profile.name)}
      {#snippet personaControl()}
        <Text size="sm" tone="mu" truncate>{profile.soul === "" ? t("bots.detail.empty") : profile.soul}</Text>
      {/snippet}
      {#snippet modelControl()}
        <Text size="sm" tone="mu" truncate>{modelText(profile)}</Text>
      {/snippet}
      {#snippet replyControl()}
        <Text size="sm" tone="mu">{replyText(profile)}</Text>
      {/snippet}
      {#snippet gatewaysControl()}
        <Stack direction="row" gap={1} wrap>
          {#each linkedGateways(profile) as gateway (gateway)}
            <Chip>{gateway}</Chip>
          {/each}
        </Stack>
      {/snippet}
      {#snippet budgetControl()}
        <Text size="sm" tone="mu" numeric>{profile.sessionCostBudget > 0 ? `${profile.sessionCostBudget} $` : t("bots.detail.budgetNone")}</Text>
      {/snippet}
      <Card label={t("bots.detail.label", { name: profile.name })}>
        <SettingRow title={t("bots.detail.persona")} description={t("bots.detail.personaHint")} control={personaControl} />
        <SettingRow title={t("bots.detail.model")} description={t("bots.detail.modelHint")} control={modelControl} divided />
        <SettingRow title={t("bots.detail.reply")} description={t("bots.detail.replyHint")} control={replyControl} divided />
        <SettingRow title={t("bots.detail.gateways")} description={t("bots.detail.gatewaysHint")} control={gatewaysControl} divided />
        <SettingRow title={t("bots.detail.budget")} description={t("bots.detail.budgetHint")} control={budgetControl} divided />
      </Card>
    {/each}
  {/if}
</Stack>
