<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, DashedNote, Notice, Plus, RefreshCw, Select, Stack, Text } from "../lib/ui";
import { loadAccountFallback, setAccountFallback } from "../model/accountFallback";
import { loadUsageLimits } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { loadVariable } from "../model/envValues";
import { failureDetail, failureLead } from "../model/failure";
import type { HealthSource } from "../model/health.svelte";
import type { Reading } from "../model/listing";
import { modelCatalogVerb } from "../model/models";
import { type AccountCard, accountRef, type ProviderCard, type ProviderPage, providerLayout, providerPage } from "../model/providers";
import { setProviderEnabled } from "../model/providerToggle";
import type { Registry } from "../model/registry.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { dailySpendVerb } from "../model/spend";
import { act, list, read } from "../verbs/call";
import { connectionDefault } from "../verbs/catalog";
import DaemonSection from "./DaemonSection.svelte";
import ProviderCompactRow from "./ProviderCompactRow.svelte";
import ProviderDialog from "./ProviderDialog.svelte";
import ProviderPanel from "./ProviderPanel.svelte";
import type { ProviderDialogState } from "./providerDialog";
import SettingsPage from "./SettingsPage.svelte";

type ReadyPage = Extract<ProviderPage, { ok: true }>;

interface Props {
  health: HealthSource;
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline, health }: Props = $props();

const defaultProviderVariable = "HERRSCHER_BACKEND";
const { language, t } = useLocale();
const pageRead = daemonResource(readPage, { online: () => daemonOnline });
const fallbackRead = daemonResource(() => loadAccountFallback(language), { online: () => daemonOnline });
const write = new SettingsWrite(reloadAll);
let toggled = $state<string[]>([]);
let dialog = $state<ProviderDialogState | null>(null);
const page = $derived(pageRead.value);
const cards = $derived(cardsShownAs("card"));
const compactCards = $derived(cardsShownAs("compact"));
const openedFirst = $derived((cards.find((card) => card.name === page?.defaultProvider) ?? cards[0])?.name);
const fallbackGroups = $derived([
  {
    label: null,
    options: [
      { value: "next", label: t("providers.fallback.next") },
      { value: "planned", label: t("providers.fallback.planned") },
    ],
  },
]);

async function readPage(): Promise<Reading<ReadyPage>> {
  const [healthRead, usage, models, monthSpend, defaultProvider] = await Promise.all([
    health.readSnapshot(language),
    loadUsageLimits(language),
    list(modelCatalogVerb, { all: true }, language),
    read(dailySpendVerb, { range: "month" }, language),
    loadVariable(defaultProviderVariable, language),
  ]);
  const built = providerPage({ health: healthRead, usage, models, monthSpend, defaultProvider });
  return built.ok ? { ok: true, value: built } : { ok: false, failure: built.failure };
}

function reloadAll() {
  return Promise.all([pageRead.reload(), fallbackRead.reload()]);
}

function cardsShownAs(layout: "card" | "compact"): ProviderCard[] {
  return page === null ? [] : page.cards.filter((card) => providerLayout(card, page.defaultProvider) === layout);
}

function toggleCard(name: string) {
  toggled = toggled.includes(name) ? toggled.filter((known) => known !== name) : [...toggled, name];
}

function redetect() {
  dialog = null;
  void reloadAll();
}

function makeDefault(card: ProviderCard, account: AccountCard) {
  const ref = accountRef(card.name, account.name);
  void write.run(ref, () => act(connectionDefault, { ref }, language));
}
</script>

{#snippet fallback()}
  {#if fallbackRead.value !== null}
    <Text size="sm" tone="di" fid="provider-fallback-label">{t("providers.fallback.label")}</Text>
    <Select
      label={t("providers.fallback.label")}
      groups={fallbackGroups}
      framed
      tooltip
      width="200px"
      shrinks
      bind:value={() => (fallbackRead.value === true ? "next" : "planned"), (next) => void write.run("fallback", () => setAccountFallback(next === "next", language))}
    />
  {/if}
{/snippet}

<SettingsPage title={t("providers.title")} description={t("providers.intro")} introFid="provider-intro" tight>
  {#snippet actions()}
    <Button variant="outline" size="sm" icon={RefreshCw} iconSize={13} disabled={!daemonOnline} onclick={() => void reloadAll()}>{t("providers.detect")}</Button>
    <Button variant="primary" size="sm" icon={Plus} iconSize={13} iconStrokeWidth={2} onclick={() => { dialog = { kind: "add" }; }}>{t("providers.add")}</Button>
  {/snippet}
  <Stack direction="column" gapCss="0">
    <DaemonSection
      resource={pageRead}
      loadingKey="providers.loading"
      offlineKey="providers.offline"
      staleKey="providers.stale"
      lineSize="sm"
    >
      {#snippet content(loaded)}
        {#if loaded.limitsFailure !== null}
          <Stack marginCss="0 0 var(--space-8)">
            <Notice lead={t("providers.limits.failed")} detail={failureDetail(loaded.limitsFailure, t)} />
          </Stack>
        {/if}
        {#each cards as card (card.name)}
          <ProviderPanel
            {card}
            isDefault={card.name === loaded.defaultProvider}
            open={toggled.includes(card.name) !== (card.name === openedFirst)}
            now={pageRead.readAt ?? 0}
            {daemonOnline}
            {registry}
            ontoggle={() => toggleCard(card.name)}
            onopen={(next) => { dialog = next; }}
            onmakedefault={(account) => makeDefault(card, account)}
            {fallback}
          />
        {/each}
        {#if compactCards.length > 0}
          <Card bare clip>
            {#each compactCards as card, index (card.name)}
              <ProviderCompactRow
                {card}
                divided={index > 0}
                frozen={!daemonOnline || write.busy !== null}
                onopen={(next) => { dialog = next; }}
                ontoggle={(enabled) => void write.run(card.name, () => setProviderEnabled(card.name, enabled, language))}
              />
            {/each}
          </Card>
        {/if}
        {#if loaded.cards.length === 0}
          <DashedNote>{t("providers.none")}</DashedNote>
        {/if}
      {/snippet}
    </DaemonSection>
    <DaemonSection resource={fallbackRead}>
      {#snippet content()}{/snippet}
    </DaemonSection>
    {#if write.failure !== null}
      <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
    {/if}
  </Stack>
</SettingsPage>

{#if dialog !== null}
  <ProviderDialog
    {dialog}
    cards={page?.cards ?? []}
    {daemonOnline}
    onopen={(next) => { dialog = next; }}
    onredetect={redetect}
    onclose={() => { dialog = null; }}
  />
{/if}
