<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, DashedNote, Notice, RefreshCw, Stack, Text } from "../lib/ui";
import { loadDaemonVerbs } from "../model/commands";
import { connectionCounts, connectionRows, countsText, expandedChoice } from "../model/connectionRows";
import { type DaemonResource, daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureDetail, failureLead, failureText } from "../model/failure";
import type { HealthSnapshot } from "../model/health";
import { modelCatalogVerb } from "../model/models";
import { announcedProviderVerbs, loadProviderInstalls, providerInstallCall, providerLoginCall, runningInstalls, someInstallEnded } from "../model/providerInstalls";
import { buildProviderCards, type ProviderCard } from "../model/providers";
import { setProviderEnabled } from "../model/providerToggle";
import type { ProviderSetup } from "../model/providerView";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { list, pluginAct } from "../verbs/call";
import ProviderConnectRow from "./ProviderConnectRow.svelte";
import ProviderDialog from "./ProviderDialog.svelte";
import type { ProviderDialogState } from "./providerDialog";

interface Props {
  snapshot: HealthSnapshot;
  healthRead: DaemonResource<HealthSnapshot>;
  online: boolean;
}

let { snapshot, healthRead, online }: Props = $props();

const installPollMilliseconds = 2000;
const loginPollMilliseconds = 5000;
const { language, t } = useLocale();
const modelsRead = daemonResource(async () => readingOfListing(await list(modelCatalogVerb, { all: true }, language)), { online: () => online });
const verbsRead = daemonResource(async () => readingOfListing(await loadDaemonVerbs(language)), { online: () => online });
const announced = $derived(announcedProviderVerbs(verbsRead.value ?? []));
const installsRead = daemonResource(
  async () => (announced.has("installs") ? loadProviderInstalls(language) : { ok: true, value: [] }),
  { online: () => online, key: () => String(announced.has("installs")) },
);
const write = new SettingsWrite(() => Promise.all([healthRead.reload(), installsRead.reload()]));
let refusals = $state<Record<string, string | null>>({});
let signingIn = $state<string[]>([]);
let dialog = $state<ProviderDialogState | null>(null);
let scanning = $state(false);
let wasRunning: string[] = [];
const cards = $derived(buildProviderCards(snapshot, { models: modelsRead.value ?? [], limits: [], spend: [] }));
const installs = $derived(installsRead.value ?? []);
const rows = $derived(connectionRows(cards, installs));
const choice = $derived(expandedChoice(rows));
const running = $derived(runningInstalls(installs));
const installing = $derived(running.length > 0);
const awaitsLogin = $derived(rows.some((row) => signingIn.includes(row.card.name) && row.card.state !== "ok"));
const frozen = $derived(!online || write.busy !== null || (verbsRead.value === null && verbsRead.failure === null));

$effect(() => (installing ? installsRead.refreshEvery(installPollMilliseconds) : undefined));
$effect(() => (awaitsLogin ? healthRead.refreshEvery(loginPollMilliseconds) : undefined));
$effect(() => {
  if (someInstallEnded(wasRunning, running)) {
    untrack(() => void healthRead.reload());
  }
  wasRunning = running;
});

async function scan() {
  scanning = true;
  await Promise.all([healthRead.reload(), modelsRead.reload(), verbsRead.reload(), installsRead.reload()]);
  scanning = false;
}

function ask(name: string, command: () => Promise<Failure | null>): Promise<boolean> {
  return write.run(name, async () => {
    const failure = await command();
    refusals = { ...refusals, [name]: failure === null ? null : failureText(failure, t) };
    return failure;
  });
}

async function signIn(name: string) {
  if (await ask(name, () => pluginAct(providerLoginCall(name), language))) {
    signingIn = [...signingIn, name];
  }
}

function setUp(card: ProviderCard, setup: ProviderSetup) {
  if (setup.kind === "install" && announced.has("install")) {
    void ask(card.name, () => pluginAct(providerInstallCall(card.name), language));
  } else if (setup.kind === "login" && announced.has("login")) {
    void signIn(card.name);
  } else {
    dialog = { kind: "setup", card, setup };
  }
}

function closeDialog() {
  dialog = null;
  void scan();
}
</script>

{#if installsRead.failure !== null}
  <Notice lead={failureLead(installsRead.failure, t)} detail={failureDetail(installsRead.failure, t)} />
{/if}
{#if rows.length === 0}
  <DashedNote>{t("firstRun.none.providers")}</DashedNote>
{:else}
  <Card bare clip label={t("firstRun.steps.providers")} fid="firstrun-providers">
    <Stack direction="row" align="center" gapCss="var(--space-8)" height="var(--size-34)" paddingCss="0 var(--space-14)" fid="connect-head">
      <Stack grow minWidthCss="0">
        <Text size="xs" weight={500} tone="di" role="status" truncate>{countsText(connectionCounts(rows), t)}</Text>
      </Stack>
      <Button variant="ghost" size="sm" icon={RefreshCw} iconSize={12} disabled={!online || scanning} onclick={() => void scan()}>{t("firstRun.scan")}</Button>
    </Stack>
    {#each rows as row (row.card.name)}
      <ProviderConnectRow
        {row}
        divided
        expanded={row.card.name === choice}
        opensBrowser={announced.has("login")}
        {frozen}
        refusal={refusals[row.card.name] ?? null}
        onsetup={(setup) => setUp(row.card, setup)}
        ontoggle={(enabled) => void ask(row.card.name, () => setProviderEnabled(row.card.name, enabled, language))}
      />
    {/each}
  </Card>
{/if}

{#if dialog !== null}
  <ProviderDialog
    {dialog}
    {cards}
    daemonOnline={online}
    onopen={(next) => { dialog = next; }}
    onredetect={closeDialog}
    onclose={closeDialog}
  />
{/if}
