<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, LiveStatus, LoaderCircle, Notice, RotateCw, Spacer, Stack, Text } from "../lib/ui";
import {
  checksByGroup,
  type HealthSnapshot,
  healthGroupLooks,
  snapshotVerdict,
  verdictLook,
} from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { applyLatest, latestRequests } from "../model/latestRequests";
import { faultDetail, faultReason } from "../model/signals";
import { clockOfDay } from "../model/time";
import HealthCheckRow from "./HealthCheckRow.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
let snapshot = $state<HealthSnapshot | null>(null);
let lastRead = $state<number | null>(null);
let pending = $state(false);
const startLoad = latestRequests();

const groups = $derived(snapshot === null ? [] : checksByGroup(snapshot));
const verdict = $derived(snapshot === null ? null : verdictLook(snapshotVerdict(snapshot)));
const fault = $derived(health.fault);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

async function load() {
  pending = true;
  await applyLatest(
    startLoad,
    () => health.readSnapshot(language),
    (next) => {
      pending = false;
      if (next.ok) {
        snapshot = next.value;
        lastRead = Date.now();
      }
    },
  );
}
</script>

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="md" weight={600}>{t("health.title")}</Text>
    <Text size="sm" tone="di">{t("health.intro")}</Text>
  </Stack>

  <Stack direction="row" gap={2} align="center" wrap>
    {#if verdict !== null}
      <Chip tone={verdict.tone}>{t(verdict.key)}</Chip>
    {/if}
    {#if lastRead !== null}
      <Text size="xs" tone="di" numeric>{t("health.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
    {/if}
    <Spacer />
    <Button variant="ghost" size="sm" icon={RotateCw} disabled={pending || !daemonOnline} onclick={() => void load()}>
      {t("health.refresh")}
    </Button>
  </Stack>

  {#if !daemonOnline}
    <Text size="sm" tone="mu">{snapshot !== null ? t("health.stale") : t("health.offline")}</Text>
  {/if}

  {#if snapshot === null}
    {#if daemonOnline && pending}
      <LiveStatus message={t("daemon.checking")} glyph={LoaderCircle} tone="di" spin />
    {:else if !pending && fault !== null}
      <Notice lead={faultReason(fault, t)} detail={faultDetail(fault, t)} />
    {/if}
  {:else}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="di">{t("health.field", { label: t("health.daemon.version") })} <Text size="sm" tone="tx" mono>{snapshot.daemon.version}</Text></Text>
      <Text size="sm" tone="di">{t("health.field", { label: t("health.daemon.socket") })} <Text size="sm" tone="tx" mono>{snapshot.daemon.socket}</Text></Text>
    </Stack>
    {#if groups.length === 0}
      <Text tone="di">{t("health.none")}</Text>
    {/if}
    {#each groups as { group, checks } (group)}
      <Stack direction="column" gap={2}>
        <Text size="xs" tone="di">{t(healthGroupLooks[group])}</Text>
        <Card>
          {#each checks as check (`${check.name}:${check.account}`)}
            <HealthCheckRow {check} />
          {/each}
        </Card>
      </Stack>
    {/each}
  {/if}
</Stack>
