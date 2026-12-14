<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, type DataColumn, DataTable, Notice, Preformatted, Stack, Text } from "../lib/ui";
import { loadHostRows } from "../model/creation";
import {
  capKey,
  type HostRow,
  hostAddCommand,
  hostStateLook,
  hostTable,
  hostTrustCommands,
  loadText,
  staleHostsKey,
} from "../model/hosts";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let listing = $state<Listing<HostRow> | null>(null);
let adding = $state(false);
const startLoad = latestRequests();

const hosts = $derived(listing?.ok ? hostTable(listing.items) : []);
const staleKey = $derived(staleHostsKey(daemonOnline, listing));
const columns = $derived<DataColumn[]>([
  { key: "host", label: t("hosts.col.host"), width: "50%" },
  { key: "load", label: t("hosts.col.load"), width: "25%" },
  { key: "state", label: t("hosts.col.state"), width: "25%" },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

async function load() {
  await applyLatest(startLoad, () => loadHostRows(language), (next) => {
    listing = next;
  });
}
</script>

{#snippet cell(host: HostRow, key: string)}
  {#if key === "host"}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="fg" weight={500}>{host.name}</Text>
      <Text size="xs" tone="di" mono truncate>{host.local ? t("hosts.local") : host.ssh}</Text>
      {#if host.maxSessions > 0}
        <Text size="xs" tone="di" numeric>{t(capKey(host.maxSessions), { count: host.maxSessions })}</Text>
      {/if}
    </Stack>
  {:else if key === "load"}
    <Text size="xs" tone="di" numeric>{loadText(host, language) ?? t("hosts.noLoad")}</Text>
  {:else}
    {@const look = hostStateLook(host, daemonOnline)}
    <Stack direction="column" gap={1}>
      <Text size="xs" tone={look.tone}>{t(look.key)}</Text>
      {#if host.keyChanged}
        <Text size="xs" tone="di">{t("hosts.keyChangedHint")}</Text>
        <Preformatted text={hostTrustCommands(host.name, t)} />
      {/if}
      {#if host.loadAt !== null}
        <Text size="xs" tone="di" numeric>{t("hosts.lastRead", { time: clockOfDay(host.loadAt, language) })}</Text>
      {/if}
    </Stack>
  {/if}
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="row" gap={3} align="start">
    <Stack direction="column" gap={1} grow>
      <Text as="h2" size="md" weight={600}>{t("hosts.title")}</Text>
      <Text size="sm" tone="di">{t("hosts.intro")}</Text>
    </Stack>
    <Button variant="primary" size="sm" pressed={adding} onclick={() => { adding = !adding; }}>{t("hosts.add")}</Button>
  </Stack>
  {#if adding}
    <Card>
      <Stack direction="column" gap={2}>
        <Text weight={600}>{t("hosts.terminal.title")}</Text>
        <Text size="xs" tone="di">{t("hosts.terminal.hint")}</Text>
        <Preformatted text={hostAddCommand(t)} />
      </Stack>
    </Card>
  {/if}
  {#if staleKey !== null}
    <Notice lead={t(staleKey)} />
  {/if}
  {#if listing === null}
    <Text tone="di">{daemonOnline ? t("hosts.loading") : t("hosts.offline")}</Text>
  {:else if !listing.ok}
    <Notice
      lead={t(`failure.${listing.failure.code}`)}
      detail={listing.failure.detail === "" ? t("daemon.noDetail") : listing.failure.detail}
    />
  {:else}
    <DataTable
      label={t("hosts.tableLabel")}
      {columns}
      rows={hosts}
      rowKey={(host) => host.name}
      {cell}
    />
    {#if listing.items.length === 0}
      <Text size="xs" tone="di">{t("hosts.none")}</Text>
    {/if}
  {/if}
</Stack>
