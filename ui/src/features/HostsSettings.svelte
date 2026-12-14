<script lang="ts">
import { untrack } from "svelte";
import { type Failure, runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Icon, Laptop, Notice, Preformatted, Progress, Select, type SelectGroup, Server, Stack, Terminal, Text } from "../lib/ui";
import { loadHostRows, loadSessionHosts } from "../model/creation";
import {
  capKey,
  checkHostArgv,
  type FullPolicy,
  type HostRow,
  type HostTone,
  hostAddCommand,
  hostStateLook,
  hostTable,
  hostTrustCommands,
  loadRatio,
  sessionsOnHost,
  setWhenFullArgv,
  staleHostsKey,
} from "../model/hosts";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import { failureOf } from "../model/reviewActions";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let listing = $state<Listing<HostRow> | null>(null);
let sessionHosts = $state<Listing<string> | null>(null);
let adding = $state(false);
let policyHost = $state("");
let policyValue = $state<FullPolicy>("refuse");
let policyFailure = $state<Failure | null>(null);
let hostFailure = $state<Failure | null>(null);
let busy = $state(false);
const startLoad = latestRequests();
const startSessions = latestRequests();

const hosts = $derived(listing?.ok ? hostTable(listing.items) : []);
const remoteHosts = $derived(hosts.filter((host) => !host.local));
const selectedRemote = $derived(remoteHosts.find((host) => host.name === policyHost) ?? remoteHosts[0] ?? null);
const staleKey = $derived(staleHostsKey(daemonOnline, listing));
const columns = $derived<DataColumn[]>([
  { key: "host", label: t("hosts.col.host") },
  { key: "sessions", label: t("hosts.col.sessions"), width: "110px" },
  { key: "load", label: t("hosts.col.load"), width: "150px" },
]);
const policyGroups = $derived<SelectGroup[]>([
  { label: null, options: remoteHosts.map((host) => ({ value: host.name, label: host.name })) },
]);
const policyOptions = $derived<SelectGroup[]>([
  {
    label: null,
    options: [
      { value: "wait", label: t("hosts.policy.wait") },
      { value: "refuse", label: t("hosts.policy.refuse") },
    ],
  },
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

function sessionCount(host: HostRow): number | null {
  return sessionHosts?.ok ? sessionsOnHost(host, sessionHosts.items) : null;
}

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

$effect(() => {
  if (!remoteHosts.some((host) => host.name === policyHost)) {
    policyHost = remoteHosts[0]?.name ?? "";
  }
});

$effect(() => {
  policyValue = selectedRemote?.whenFull ?? "refuse";
});

async function load() {
  await Promise.all([
    applyLatest(startLoad, () => loadHostRows(language), (next) => {
      listing = next;
    }),
    applyLatest(startSessions, () => loadSessionHosts(language), (next) => {
      sessionHosts = next;
    }),
  ]);
}

async function run(argv: string[], onFailure: (failure: Failure | null) => void) {
  busy = true;
  onFailure(failureOf(await runCommand(argv, language)));
  await load();
  busy = false;
}

function savePolicy() {
  if (selectedRemote === null) {
    return;
  }
  void run(setWhenFullArgv(selectedRemote.name, policyValue), (failure) => {
    policyFailure = failure;
  });
}

function checkSelected() {
  if (selectedRemote === null) {
    return;
  }
  void run(checkHostArgv(selectedRemote.name), (failure) => {
    hostFailure = failure;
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
  {:else if key === "sessions"}
    {#if sessionCount(host) === null}
      <Text size="xs" tone="di">{t("hosts.noLoad")}</Text>
    {:else}
      <Text size="sm" tone="fg" numeric>{sessionCount(host)}</Text>
    {/if}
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
    <Card>
      <Stack direction="column" gap={3}>
        <Stack direction="column" gap={1}>
          <Text weight={600}>{t("hosts.policy.title")}</Text>
          <Text size="xs" tone="di">{t("hosts.policy.intro")}</Text>
        </Stack>
        {#if selectedRemote === null}
          <Text size="xs" tone="di">{t("hosts.policy.none")}</Text>
        {:else}
          <Stack direction="row" gap={3} align="end" wrap>
            <Select bind:value={policyHost} label={t("hosts.policy.host")} groups={policyGroups} disabled={busy} />
            <Select bind:value={policyValue} label={t("hosts.policy.label")} groups={policyOptions} disabled={busy} />
            <Button variant="outline" size="sm" disabled={busy} onclick={savePolicy}>{t("hosts.policy.save")}</Button>
            <Button variant="outline" size="sm" disabled={busy} onclick={checkSelected}>{t("hosts.policy.check")}</Button>
          </Stack>
        {/if}
        {#if policyFailure !== null}
          <Notice lead={t(`failure.${policyFailure.code}`)} detail={policyFailure.detail === "" ? t("daemon.noDetail") : policyFailure.detail} />
        {/if}
        {#if hostFailure !== null}
          <Notice lead={t(`failure.${hostFailure.code}`)} detail={hostFailure.detail === "" ? t("daemon.noDetail") : hostFailure.detail} />
        {/if}
      </Stack>
    </Card>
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
