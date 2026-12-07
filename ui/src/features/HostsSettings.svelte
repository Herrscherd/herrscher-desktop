<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, type DataColumn, DataTable, Notice, Preformatted, Stack, Text } from "../lib/ui";
import { loadHostRows } from "../model/creation";
import { type HostRow, hostAddCommand, hostStateLook, hostTable, loadText } from "../model/hosts";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import { clockOfDay } from "../model/time";

const { language, t } = useLocale();
let listing = $state<Listing<HostRow> | null>(null);
let adding = $state(false);
const startLoad = latestRequests();

const hosts = $derived(listing?.ok ? hostTable(listing.items) : []);
const columns = $derived<DataColumn[]>([
  { key: "host", label: t("hosts.col.host") },
  { key: "load", label: t("hosts.col.load") },
  { key: "state", label: t("hosts.col.state") },
]);

onMount(() => {
  void load();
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
        <Text size="xs" tone="di" numeric>{t("hosts.cap", { count: host.maxSessions })}</Text>
      {/if}
    </Stack>
  {:else if key === "load"}
    <Text size="xs" tone="di" numeric>{loadText(host, language) ?? t("hosts.noLoad")}</Text>
  {:else}
    {@const look = hostStateLook(host)}
    <Stack direction="column" gap={1}>
      <Text size="xs" tone={look.tone}>{t(look.key)}</Text>
      {#if host.keyChanged}
        <Text size="xs" tone="di">{t("hosts.keyChangedHint")}</Text>
      {/if}
      {#if host.loadAt !== null}
        <Text size="xs" tone="di" numeric>{t("hosts.checkedAt", { time: clockOfDay(host.loadAt, language) })}</Text>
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
        <Preformatted text={hostAddCommand} />
      </Stack>
    </Card>
  {/if}
  {#if listing === null}
    <Text tone="di">{t("hosts.loading")}</Text>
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
