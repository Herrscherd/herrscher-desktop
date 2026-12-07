<script lang="ts">
import { getVersion } from "@tauri-apps/api/app";
import { onMount } from "svelte";
import { runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Column,
  Dot,
  EmptyState,
  LoaderCircle,
  Notice,
  Pane,
  RotateCw,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { daemonCheck } from "../model/firstRun";
import { formatDateTime } from "../model/format";
import { type HealthSnapshot, parseHealth, stateLook } from "../model/health";
import { readSignal, type SignalFault } from "../model/signals";
import {
  faultNotice,
  memoryChecks,
  systemGroups,
  uptimeMilliseconds,
  uptimeText,
} from "../model/system";
import SystemDiagnostic from "./SystemDiagnostic.svelte";

const { language, t } = useLocale();

type Load =
  | { kind: "loading" }
  | { kind: "ready"; snapshot: HealthSnapshot }
  | { kind: "failed"; fault: SignalFault };

let load = $state<Load>({ kind: "loading" });
let appVersion = $state<string | null>(null);
const snapshot = $derived(load.kind === "ready" ? load.snapshot : null);
const failure = $derived(load.kind === "failed" ? faultNotice(load.fault) : null);
const daemon = $derived(snapshot === null ? null : daemonCheck(snapshot));
const groups = $derived(snapshot === null ? [] : systemGroups(snapshot));
const memories = $derived(snapshot === null ? [] : memoryChecks(snapshot));
const uptime = $derived(
  snapshot === null ? null : uptimeMilliseconds(snapshot.daemon.started, snapshot.probedAt),
);

async function refresh() {
  load = { kind: "loading" };
  const reading = readSignal(await runCommand(["health", "--json"], language), parseHealth, "health");
  load = reading.ok ? { kind: "ready", snapshot: reading.value } : { kind: "failed", fault: reading.fault };
}

async function loadAppVersion() {
  try {
    appVersion = await getVersion();
  } catch {
    appVersion = null;
  }
}

onMount(() => {
  void refresh();
  void loadAppVersion();
});
</script>

<Pane label={t("system.label")}>
  {#snippet header()}
    <Text as="h2" size="md" weight={600}>{t("system.title")}</Text>
    <Spacer />
    <Button
      variant="ghost"
      size="sm"
      icon={RotateCw}
      disabled={load.kind === "loading"}
      onclick={() => void refresh()}>{t("system.refresh")}</Button>
  {/snippet}
  <Column width={680}>
    {#if load.kind === "loading"}
      <EmptyState glyph={LoaderCircle} spin title={t("daemon.checking")} />
    {:else if failure !== null}
      <Notice lead={t(`failure.${failure.code}`)} detail={failure.detail} />
    {:else if snapshot !== null}
      <Stack gap={2}>
        <Text as="h3" size="sm" weight={500} tone="mu">{t("system.section.daemon")}</Text>
        <Card>
          <Stack gap={2}>
            {#if daemon === null}
              <Text tone="mu">{t("firstRun.daemon.missing")}</Text>
            {:else}
              {@const look = stateLook(daemon.state)}
              <Stack direction="row" gap={2} align="center">
                <Dot tone={look.tone} />
                <Text weight={500}>{t(look.key)}</Text>
              </Stack>
            {/if}
            {#if snapshot.daemon.pid > 0}
              <Text size="sm" tone="mu">{t("system.daemon.pid")}: <Text size="sm" tone="tx" mono numeric>{snapshot.daemon.pid}</Text></Text>
            {/if}
            {#if uptime !== null}
              <Text size="sm" tone="mu">{t("system.daemon.uptime", { uptime: uptimeText(uptime, t) })}</Text>
            {/if}
            {#if snapshot.probedAt !== ""}
              <Text size="xs" tone="di">{t("system.daemon.probedAt", { time: formatDateTime(language, snapshot.probedAt) })}</Text>
            {/if}
          </Stack>
        </Card>
      </Stack>

      <Stack gap={2}>
        <Text as="h3" size="sm" weight={500} tone="mu">{t("system.section.diagnostic")}</Text>
        {#if groups.length === 0}
          <Text tone="mu">{t("system.empty")}</Text>
        {:else}
          <Stack gap={4}>
            {#each groups as group (group.group)}
              <SystemDiagnostic {group} />
            {/each}
          </Stack>
        {/if}
      </Stack>

      <Stack gap={2}>
        <Text as="h3" size="sm" weight={500} tone="mu">{t("system.section.storage")}</Text>
        <Card>
          <Stack gap={2}>
            {#if snapshot.daemon.socket !== ""}
              <Text size="sm" tone="mu">{t("system.storage.socket")}: <Text size="sm" tone="tx" mono>{snapshot.daemon.socket}</Text></Text>
            {/if}
            {#if memories.length === 0}
              <Text size="sm" tone="mu">{t("system.storage.none")}</Text>
            {:else}
              {#each memories as memory (memory.name)}
                {@const look = stateLook(memory.state)}
                <Stack direction="row" gap={2} align="center">
                  <Dot tone={look.tone} />
                  <Text size="sm" tone="tx">{t("system.storage.memory")}: {memory.name}</Text>
                  <Spacer />
                  <Text size="sm" tone="mu">{t(look.key)}</Text>
                </Stack>
              {/each}
            {/if}
          </Stack>
        </Card>
      </Stack>

      <Stack gap={2}>
        <Text as="h3" size="sm" weight={500} tone="mu">{t("system.section.about")}</Text>
        <Card>
          <Stack gap={2}>
            {#if appVersion !== null}
              <Text size="sm" tone="mu">{t("system.about.app")}: <Text size="sm" tone="tx" mono>{appVersion}</Text></Text>
            {/if}
            {#if snapshot.daemon.version !== ""}
              <Text size="sm" tone="mu">{t("system.about.daemon")}: <Text size="sm" tone="tx" mono>{snapshot.daemon.version}</Text></Text>
            {/if}
          </Stack>
        </Card>
      </Stack>
    {/if}
  </Column>
</Pane>
