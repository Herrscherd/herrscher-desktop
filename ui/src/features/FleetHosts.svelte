<script lang="ts">
import { outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  CircleAlert,
  Cloud,
  Dot,
  Icon,
  Laptop,
  LiveStatus,
  Plus,
  Power,
  Progress,
  Server,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { whileBusy } from "../model/busy";
import { failureDetail, failureLead } from "../model/failure";
import {
  type HostRow,
  hostPriceText,
  hostStanding,
  hostStartCall,
  hostTable,
  isHostAsleep,
  measuredAgoText,
  measuredLoadRatio,
  measuredRamPercent,
  memoryText,
  sessionsOnHost,
} from "../model/hosts";
import { percentText } from "../model/providers";
import type { Workspace } from "../model/workspace.svelte";
import { sendCall } from "../verbs/call";

interface Props {
  workspace: Workspace;
  sessionHosts: readonly string[];
  onadd: () => void;
}

let { workspace, sessionHosts, onadd }: Props = $props();

const { language, t } = useLocale();
let starting = $state(false);
let startNotice = $state<{ host: string; text: string } | null>(null);
const clock = $derived(workspace.daemonNow ?? workspace.now);
const hosts = $derived(
  hostTable(workspace.hostRows).map((host) => ({
    host,
    standing: hostStanding(host, workspace.online),
    sessions: host.sessions ?? sessionsOnHost(host, sessionHosts),
    kind: [t(kindKeyOf(host)), memoryText(host, language)].filter((part) => part !== null).join(", "),
    price: hostPriceText(host, language),
    meters: [
      { key: "fleet.hosts.cpuMeter", ratio: measuredLoadRatio(host), fill: "info", readAt: host.loadAt },
      { key: "fleet.hosts.ramMeter", ratio: ratioOf(measuredRamPercent(host)), fill: "mu", readAt: host.resourcesAt },
    ] as const,
  })),
);

function ratioOf(percent: number | null): number | null {
  return percent === null ? null : percent / 100;
}

function kindKeyOf(host: HostRow) {
  if (host.local) {
    return "fleet.hosts.localHint";
  }
  return host.ephemeral ? "fleet.hosts.ephemeral" : "fleet.hosts.ssh";
}

function glyphOf(host: HostRow) {
  if (host.local) {
    return Laptop;
  }
  return host.ephemeral ? Cloud : Server;
}

async function start(host: HostRow) {
  startNotice = null;
  await whileBusy(
    (value) => {
      starting = value;
    },
    async () => {
      const failure = outcomeFailure(await sendCall(hostStartCall(host.name), language));
      startNotice = failure === null ? null : { host: host.name, text: `${failureLead(failure, t)} ${failureDetail(failure, t)}` };
      await workspace.refresh();
    },
  );
}
</script>

<Card bare clip>
  {#snippet header()}
    <Icon glyph={Server} size={13} tone="mu" />
    <Text as="h3" size="md" weight={500} tone="fg">{t("fleet.hosts.title")}</Text>
    <Spacer />
    <Button variant="ghost" size="sm" icon={Plus} iconSize={12} onclick={onadd}>{t("fleet.hosts.add")}</Button>
  {/snippet}
  {#each hosts as { host, standing, sessions, kind, price, meters } (host.name)}
    <Stack direction="column" paddingCss="var(--space-10) var(--space-12)" divided>
      <Stack direction="row" gap={2} align="center">
        <Icon glyph={glyphOf(host)} size={14} tone="tx" />
        <Text size="md" weight={500} tone="fg" truncate>{host.name}</Text>
        <Dot tone={standing.tone} label={t(standing.key)} />
        <Text size="xs" tone="di" truncate title={measuredAgoText(host.reachableAt, clock, t) ?? undefined}>{kind}</Text>
        <Spacer />
        <Text size="xs" tone="mu" numeric wrap="nowrap">
          {standing.up ? t(sessions === 1 ? "fleet.hosts.sessions.one" : "fleet.hosts.sessions.many", { count: sessions }) : t(standing.key)}
        </Text>
      </Stack>
      {#if isHostAsleep(host)}
        {#if price !== null || host.startable}
          <Stack direction="row" gap={2} align="center" marginCss="var(--space-8) 0 0">
            <Icon glyph={Power} size={12} tone="di" />
            <Text size="xs" tone="di" truncate>
              {price === null ? t("fleet.hosts.onDemand") : t("fleet.hosts.onDemandPrice", { price })}
            </Text>
            <Spacer />
            {#if host.startable}
              <Button variant="ghost" size="sm" disabled={starting || !workspace.online} onclick={() => start(host)}>{t("fleet.hosts.start")}</Button>
            {/if}
          </Stack>
        {/if}
      {:else}
        {#each meters as meter, index (meter.key)}
          {#if meter.ratio !== null}
            <Stack direction="row" gap={2} align="center" marginCss={index === 0 ? "var(--space-8) 0 0" : "var(--space-4) 0 0"}>
              <Text size="xs" tone="di" width="28px">{t(meter.key)}</Text>
              <Progress value={meter.ratio} label={t(meter.key)} grow fill={meter.fill} />
              <Stack direction="row" justify="end" minWidthCss="var(--space-30)">
                <Text size="xs" tone="di" numeric title={measuredAgoText(meter.readAt, clock, t) ?? undefined}>{percentText(meter.ratio * 100, language)}</Text>
              </Stack>
            </Stack>
          {/if}
        {/each}
      {/if}
      {#if startNotice?.host === host.name}
        <LiveStatus message={startNotice.text} glyph={CircleAlert} tone="err" />
      {/if}
    </Stack>
  {/each}
</Card>
