<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, EmptyState, LoaderCircle, Notice, RotateCw, Spacer, Stack, Text } from "../lib/ui";
import { loadHealthSnapshot } from "../model/creation";
import {
  checksByGroup,
  type HealthSnapshot,
  healthGroupLooks,
  snapshotVerdict,
  verdictLook,
} from "../model/health";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import { clockOfDay } from "../model/time";
import HealthCheckRow from "./HealthCheckRow.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let reading = $state<Reading<HealthSnapshot> | null>(null);
let lastRead = $state<number | null>(null);
let pending = $state(false);
const startLoad = latestRequests();

const groups = $derived(reading?.ok ? checksByGroup(reading.value) : []);
const verdict = $derived(reading?.ok ? verdictLook(snapshotVerdict(reading.value)) : null);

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
    () => loadHealthSnapshot(language),
    (next) => {
      reading = next;
      pending = false;
      if (next.ok) {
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
    <Button variant="ghost" size="sm" icon={RotateCw} disabled={pending} onclick={() => void load()}>
      {t("health.refresh")}
    </Button>
  </Stack>

  {#if !daemonOnline}
    <Text size="sm" tone="mu">{reading === null ? t("health.offline") : t("health.stale")}</Text>
  {/if}

  {#if reading === null}
    {#if daemonOnline}
      <EmptyState glyph={LoaderCircle} spin title={t("daemon.checking")} />
    {:else}
      <Button variant="ghost" size="sm" icon={RotateCw} disabled={pending} onclick={() => void load()}>
        {t("daemon.retry")}
      </Button>
    {/if}
  {:else if !reading.ok}
    <Notice lead={t(`failure.${reading.failure.code}`)} detail={reading.failure.detail === "" ? t("daemon.noDetail") : reading.failure.detail} />
    <Stack direction="row">
      <Button variant="ghost" size="sm" icon={RotateCw} disabled={pending} onclick={() => void load()}>
        {t("daemon.retry")}
      </Button>
    </Stack>
  {:else}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="di">{t("health.daemon.version")}: <Text size="sm" tone="tx" mono>{reading.value.daemon.version}</Text></Text>
      <Text size="sm" tone="di">{t("health.daemon.socket")}: <Text size="sm" tone="tx" mono>{reading.value.daemon.socket}</Text></Text>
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
