<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Icon, Laptop, Notice, Preformatted, Progress, Server, Stack, Terminal, Text } from "../lib/ui";
import { loadHostRows } from "../model/creation";
import {
  capKey,
  type HostRow,
  type HostTone,
  hostAddCommand,
  hostStateLook,
  hostTable,
  hostTrustCommands,
  loadRatio,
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
  { key: "host", label: t("hosts.col.host") },
  { key: "load", label: t("hosts.col.load"), width: "150px" },
]);

const chipTones: Record<HostTone, "neutral" | "ok" | "err"> = {
  ok: "ok",
  err: "err",
  di: "neutral",
  fg: "neutral",
};

function cpuPercent(host: HostRow): number | null {
  const ratio = loadRatio(host);
  return ratio === null ? null : Math.round(ratio * 100);
}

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
    <Stack direction="row" gap={3} align="center">
      <Icon glyph={host.local ? Laptop : Server} size={15} tone="mu" />
      <Stack direction="column" gap={1} grow>
        <Stack direction="row" gap={2} align="center">
          <Text size="sm" tone="fg" weight={500}>{host.name}</Text>
          <Chip tone={chipTones[hostStateLook(host, daemonOnline).tone]}>{t(hostStateLook(host, daemonOnline).key)}</Chip>
          {#if host.local}
            <Chip>{t("hosts.local")}</Chip>
          {/if}
        </Stack>
        {#if !host.local}
          <Text size="xs" tone="di" mono truncate>{host.ssh}</Text>
        {/if}
        {#if host.maxSessions > 0}
          <Text size="xs" tone="di" numeric>{t(capKey(host.maxSessions), { count: host.maxSessions })}</Text>
        {/if}
        {#if host.keyChanged}
          <Text size="xs" tone="di">{t("hosts.keyChangedHint")}</Text>
          <Preformatted text={hostTrustCommands(host.name)} />
        {/if}
        {#if host.loadAt !== null}
          <Text size="xs" tone="di" numeric>{t("hosts.lastRead", { time: clockOfDay(host.loadAt, language) })}</Text>
        {/if}
      </Stack>
    </Stack>
  {:else if cpuPercent(host) === null}
    <Text size="xs" tone="di">{t("hosts.noLoad")}</Text>
  {:else}
    <Stack direction="row" gap={2} align="center">
      <Progress value={(cpuPercent(host) ?? 0) / 100} label={t("hosts.col.load")} width={80} fill="mu" decorative />
      <Text size="xs" tone="mu" numeric width="62px">{t("hosts.cpu", { percent: cpuPercent(host) ?? 0 })}</Text>
    </Stack>
  {/if}
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="row" gap={4} align="start">
    <Stack direction="column" gap={1} grow>
      <Text as="h2" size="md" weight={600}>{t("hosts.title")}</Text>
      <Text size="sm" tone="di">{t("hosts.intro")}</Text>
    </Stack>
    <Button variant="outline" size="sm" icon={Terminal} pressed={adding} onclick={() => { adding = !adding; }}>{t("hosts.terminal.title")}</Button>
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
