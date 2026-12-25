<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Card,
  Chip,
  type DataColumn,
  DataTable,
  Dot,
  Kpi,
  Monogram,
  Notice,
  SearchField,
  SettingRow,
  Stack,
  Switch,
  Text,
  TriangleAlert,
  WandSparkles,
} from "../lib/ui";
import { loadSkills } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { type HealthCheck, noticeLook, stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { readLearnSetting, writeLearnSetting } from "../model/learn";
import { LearnToggle } from "../model/learnToggle.svelte";
import type { Listing } from "../model/listing";
import { memoryBackends } from "../model/memory";
import { loadMemorySearch, type MemoryHit, memoryKindText, scheduleMemorySearch } from "../model/memorySearch";
import { learnedSkills, learnedSkillsAwaitingApproval, skillQualifiers } from "../model/skills";
import { clockOfDay } from "../model/time";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsReload from "./SettingsReload.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const snapshot = daemonResource(() => health.readSnapshot(language), online);
const skills = daemonResource(() => loadSkills(language).then(readingOfListing), online);
const learn = daemonResource(() => readLearnSetting(language), online);
const learnToggle = new LearnToggle(
  (enabled) => writeLearnSetting(enabled, language),
  () => learn.reload(),
);
let query = $state("");
let found = $state<Listing<MemoryHit> | null>(null);
const skillItems = $derived(skills.value ?? []);
const learned = $derived(learnedSkills(skillItems).length);
const awaiting = $derived(learnedSkillsAwaitingApproval(skillItems));
const qualifiers = $derived(skillQualifiers(skillItems));
const searched = $derived(query.trim());
const memoryColumns: DataColumn[] = $derived([
  { key: "kind", label: t("memory.column.type"), width: "16%" },
  { key: "title", label: t("memory.column.memory"), width: "84%" },
]);

async function reloadAll() {
  await Promise.all([snapshot.reload(), skills.reload(), learn.reload()]);
}

$effect(() => {
  const text = searched;
  if (text === "") {
    found = null;
    return;
  }
  let stale = false;
  const cancel = scheduleMemorySearch(() => {
    void loadMemorySearch(language, text).then((listing) => {
      if (!stale) {
        found = listing;
      }
    });
  });
  return () => {
    stale = true;
    cancel();
  };
});

</script>

{#snippet backendRow(check: HealthCheck, divided: boolean)}
  {@const look = stateLook(check.state)}
  {@const detail = check.detail === null ? null : noticeLook(check.detail)}
  <Stack direction="row" gap={2} align="center" paddingCss="var(--space-10) var(--space-14)" {divided}>
    <Dot tone={look.tone} />
    <Text weight={500} mono>{check.name}</Text>
    <Stack direction="row" justify="end" grow>
      <Text size="sm" tone="mu">{detail === null ? t(look.key) : t(detail.key, detail.params)}</Text>
    </Stack>
  </Stack>
{/snippet}

<SettingsPage title={t("memory.title")} description={t("memory.intro")}>
  {#snippet actions()}
    <SettingsReload
      readAt={snapshot.readAt === null ? null : t("memory.lastRead", { time: clockOfDay(snapshot.readAt, language) })}
      disabled={!daemonOnline}
      onreload={reloadAll}
    />
  {/snippet}
  <DaemonSection
    resource={snapshot}
    loadingKey="memory.loading"
    offlineKey="memory.offline"
    staleKey="memory.stale"
    emptyKey="memory.none"
    isEmpty={(snap) => memoryBackends(snap).length === 0}
  >
    {#snippet content(snap)}
      <SettingsSection title={t("memory.backends")}>
        <Card bare>
          {#each memoryBackends(snap) as check, index (check.name)}
            {@render backendRow(check, index > 0)}
          {/each}
        </Card>
      </SettingsSection>
    {/snippet}
  </DaemonSection>
  <DaemonSection resource={skills}>
    {#snippet content()}
      <Stack direction="row" gap={3}>
        <Kpi
          glyph={WandSparkles}
          label={t("memory.kpi.skills")}
          value={learned}
          valueSize="figure"
          hint={t("memory.kpi.skillsDetail")}
          wrapHint
        />
        <Kpi
          glyph={TriangleAlert}
          glyphTone="warn"
          label={t("memory.kpi.review")}
          value={awaiting.length}
          valueSize="figure"
          hint={t("skills.stat.reviewDetail")}
          wrapHint
        />
      </Stack>
    {/snippet}
  </DaemonSection>
  {#if learn.reading !== null}
    <SettingsSection title={t("memory.recall.title")}>
      <Card bare>
        <DaemonSection resource={learn} paddingCss="var(--space-12) var(--space-14)">
          {#snippet content(enabled)}
            {#if learnToggle.failure !== null}
              <Stack paddingCss="var(--space-12) var(--space-14)">
                <Notice
                  lead={failureLead(learnToggle.failure, t)}
                  detail={failureDetail(learnToggle.failure, t)}
                />
              </Stack>
            {/if}
            <SettingRow title={t("memory.learn.title")} description={t("memory.learn.intro")}>
              {#snippet control()}
                <Switch
                  checked={enabled}
                  label={t("memory.learn.title")}
                  onchange={(next) => learnToggle.set(next)}
                />
              {/snippet}
            </SettingRow>
          {/snippet}
        </DaemonSection>
      </Card>
    </SettingsSection>
  {/if}
  <Card bare>
    {#snippet header()}
      <Stack grow><Text size="md" weight={500} tone="fg">{t("memory.table.title")}</Text></Stack>
      <SearchField bind:value={query} label={t("memory.search.label")} placeholder={t("memory.search.label")} width={180} />
    {/snippet}
    {#if searched === ""}
      <Stack paddingCss="var(--space-12) var(--space-14)"><Text size="sm" tone="di">{t("memory.search.hint")}</Text></Stack>
    {:else if found === null}
      <Stack paddingCss="var(--space-12) var(--space-14)"><Text size="sm" tone="di">{t("memory.search.loading")}</Text></Stack>
    {:else if !found.ok}
      <Stack paddingCss="var(--space-12) var(--space-14)">
        <Notice
          lead={failureLead(found.failure, t)}
          detail={failureDetail(found.failure, t)}
        />
      </Stack>
    {:else if found.items.length === 0}
      <Stack paddingCss="var(--space-12) var(--space-14)"><Text size="sm" tone="di">{t("memory.search.none")}</Text></Stack>
    {:else}
      <DataTable label={t("memory.table.title")} columns={memoryColumns} rows={found.items} rowKey={(hit) => hit.key}>
        {#snippet cell(hit: MemoryHit, key: string)}
          {#if key === "kind"}
            <Chip size="xs">{memoryKindText(hit.kind, t)}</Chip>
          {:else}
            <Text tone="fg" size="sm" truncate>{hit.title}</Text>
          {/if}
        {/snippet}
      </DataTable>
    {/if}
  </Card>
  {#if skills.reading?.ok === true}
    <Card bare>
      {#snippet header()}
        <Stack grow><Text size="md" weight={500} tone="fg">{t("memory.skills.title")}</Text></Stack>
        <Chip tone="warn">{awaiting.length}</Chip>
      {/snippet}
      {#if awaiting.length === 0}
        <Stack paddingCss="var(--space-12) var(--space-14)"><Text size="sm" tone="di">{t("memory.skills.none")}</Text></Stack>
      {:else}
        {#each awaiting as skill (skill.name)}
          <Stack direction="row" gap={3} align="center" paddingCss="var(--space-10) var(--space-14)">
            <Monogram letter="/" size="sm" />
            <Stack direction="column" grow>
              <Stack direction="row" gap={2} align="center">
                <Text size="sm" tone="fg" mono>{skill.label}</Text>
                {#if qualifiers.has(skill.name)}
                  <Text size="xs" tone="di" mono>{qualifiers.get(skill.name)}</Text>
                {/if}
              </Stack>
              {#if skill.description !== ""}
                <Text size="sm" tone="di">{skill.description}</Text>
              {/if}
              <Text size="xs" tone="di" numeric>
                {skill.lastSeen === null ? t("memory.skills.neverUsed") : t("memory.skills.lastUsed", { when: formatDateTime(language, skill.lastSeen) })}
              </Text>
            </Stack>
          </Stack>
        {/each}
      {/if}
    </Card>
  {/if}
</SettingsPage>
