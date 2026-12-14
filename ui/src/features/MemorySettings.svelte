<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Chip, Dot, Notice, SettingRow, Spacer, Stack, Text } from "../lib/ui";
import { loadHealthSnapshot, loadSkills } from "../model/creation";
import { type HealthCheck, type HealthSnapshot, noticeLook, stateLook } from "../model/health";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import { memoryBackends, staleMemoryKey } from "../model/memory";
import { learnedSkillsAwaitingApproval, type SkillOption } from "../model/skills";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let reading = $state<Reading<HealthSnapshot> | null>(null);
let lastRead = $state<number | null>(null);
let skills = $state<Listing<SkillOption> | null>(null);
const startLoad = latestRequests();
const startSkillsLoad = latestRequests();

const backends = $derived(reading?.ok ? memoryBackends(reading.value) : []);
const staleKey = $derived(staleMemoryKey(daemonOnline, reading));
const awaiting = $derived(skills?.ok ? learnedSkillsAwaitingApproval(skills.items) : []);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
      void loadLearnedSkills();
    });
  }
});

async function load() {
  await applyLatest(
    startLoad,
    () => loadHealthSnapshot(language),
    (next) => {
      reading = next;
      if (next.ok) {
        lastRead = Date.now();
      }
    },
  );
}

async function loadLearnedSkills() {
  await applyLatest(
    startSkillsLoad,
    () => loadSkills(language),
    (next) => {
      skills = next;
    },
  );
}
</script>

{#snippet backendCard(check: HealthCheck)}
  {@const look = stateLook(check.state)}
  <Card>
    <Stack direction="column" gap={3}>
      <Stack direction="row" gap={2} align="center">
        <Dot tone={look.tone} />
        <Text weight={500} mono>{check.name}</Text>
        <Spacer />
        <Text size="sm" tone="mu">{t(look.key)}</Text>
      </Stack>
      {#if check.detail !== null}
        {@const detail = noticeLook(check.detail)}
        <Text size="sm" tone="mu">{t(detail.key, detail.params)}</Text>
      {/if}
    </Stack>
  </Card>
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="md" weight={600}>{t("memory.title")}</Text>
    <Text size="sm" tone="di">{t("memory.intro")}</Text>
  </Stack>
  {#if reading === null}
    <Text tone="di">{daemonOnline ? t("memory.loading") : t("memory.offline")}</Text>
  {:else}
    {#if staleKey !== null}
      <Notice lead={t(staleKey)} />
    {/if}
    {#if lastRead !== null}
      <Text size="xs" tone="di" numeric>{t("memory.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
    {/if}
    {#if !reading.ok}
      <Notice
        lead={t(`failure.${reading.failure.code}`)}
        detail={reading.failure.detail === "" ? t("daemon.noDetail") : reading.failure.detail}
      />
    {:else}
      <Text size="xs" tone="di">{t("memory.backends")}</Text>
      <Stack direction="column" gap={3}>
        {#each backends as check (check.name)}
          {@render backendCard(check)}
        {/each}
      </Stack>
      {#if backends.length === 0}
        <Text tone="di">{t("memory.none")}</Text>
      {/if}
      <Text size="sm" tone="di">{t("memory.unexposed")}</Text>
    {/if}
  {/if}
  {#if skills !== null}
    {#if !skills.ok}
      <Notice
        lead={t(`failure.${skills.failure.code}`)}
        detail={skills.failure.detail === "" ? t("daemon.noDetail") : skills.failure.detail}
      />
    {:else}
      <Card flush>
        {#snippet header()}
          <Stack grow><Text weight={500} tone="fg">{t("memory.skills.title")}</Text></Stack>
          <Chip tone="warn">{t("memory.skills.pending", { count: awaiting.length })}</Chip>
        {/snippet}
        {#if awaiting.length === 0}
          <Stack paddingCss="12px 14px"><Text size="sm" tone="di">{t("memory.skills.none")}</Text></Stack>
        {:else}
          {#each awaiting as skill (skill.name)}
            <SettingRow
              title={skill.name}
              titleCode
              description={skill.lastSeen === "" ? "" : t("memory.skills.lastSeen", { when: skill.lastSeen })}
              divided
            />
          {/each}
        {/if}
      </Card>
    {/if}
  {/if}
</Stack>

