<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, LiveStatus, LoaderCircle, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { checksByGroup, healthGroupLooks, snapshotVerdict, verdictLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { clockOfDay } from "../model/time";
import DaemonFacts from "./DaemonFacts.svelte";
import DaemonSection from "./DaemonSection.svelte";
import HealthCheckList from "./HealthCheckList.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsReload from "./SettingsReload.svelte";
import SettingsSection from "./SettingsSection.svelte";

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

<SettingsPage title={t("health.title")} description={t("health.intro")}>
  {#snippet actions()}
    <SettingsReload
      label={t("health.refresh")}
      readAt={snapshot.readAt === null ? null : t("health.lastRead", { time: clockOfDay(snapshot.readAt, language) })}
      disabled={snapshot.pending || !daemonOnline}
      onreload={() => void snapshot.reload()}
    />
  {/snippet}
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
      <Stack direction="row" gap={4} align="center" wrap>
        {#if verdict !== null}
          <Chip tone={verdict.tone}>{t(verdict.key)}</Chip>
        {/if}
        <DaemonFacts daemon={read.daemon} />
      </Stack>
      {#each checksByGroup(read) as { group, checks } (group)}
        <SettingsSection title={t(healthGroupLooks[group])}>
          <HealthCheckList {checks} />
        </SettingsSection>
      {/each}
    {/snippet}
  </DaemonSection>
</SettingsPage>
