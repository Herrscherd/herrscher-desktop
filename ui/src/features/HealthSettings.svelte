<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, LiveStatus, LoaderCircle, RotateCw, Spacer, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { checksByGroup, healthGroupLooks, snapshotVerdict, verdictLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { clockOfDay } from "../model/time";
import DaemonSection from "./DaemonSection.svelte";
import HealthCheckRow from "./HealthCheckRow.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
const snapshot = daemonResource(() => health.readSnapshot(language), { online: () => daemonOnline });
const current = $derived(snapshot.value);

const verdict = $derived(current === null ? null : verdictLook(snapshotVerdict(current)));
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
    {#if snapshot.readAt !== null}
      <Text size="xs" tone="di" numeric>{t("health.lastRead", { time: clockOfDay(snapshot.readAt, language) })}</Text>
    {/if}
    <Spacer />
    <Button variant="ghost" size="sm" icon={RotateCw} disabled={snapshot.pending || !daemonOnline} onclick={() => void snapshot.reload()}>
      {t("health.refresh")}
    </Button>
  </Stack>

  {#if !daemonOnline}
    <Text size="sm" tone="mu">{current !== null ? t("health.stale") : t("health.offline")}</Text>
  {/if}

  <DaemonSection
    resource={snapshot}
    emptyKey="health.none"
    isEmpty={(read) => checksByGroup(read).length === 0}
  >
    {#snippet loading()}
      <LiveStatus message={t("daemon.checking")} glyph={LoaderCircle} tone="di" spin />
    {/snippet}
    {#snippet content(read)}
      <Stack direction="column" gap={1}>
        <Text size="sm" tone="di">{t("health.field", { label: t("health.daemon.version") })} <Text size="sm" tone="tx" mono>{read.daemon.version}</Text></Text>
        <Text size="sm" tone="di">{t("health.field", { label: t("health.daemon.socket") })} <Text size="sm" tone="tx" mono>{read.daemon.socket}</Text></Text>
      </Stack>
      {#each checksByGroup(read) as { group, checks } (group)}
        <Stack direction="column" gap={2}>
          <Text size="xs" tone="di">{t(healthGroupLooks[group])}</Text>
          <Card>
            {#each checks as check (`${check.name}:${check.account}`)}
              <HealthCheckRow {check} />
            {/each}
          </Card>
        </Stack>
      {/each}
    {/snippet}
  </DaemonSection>
</Stack>
