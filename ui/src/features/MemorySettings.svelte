<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Card,
  Chip,
  type DataColumn,
  DataTable,
  Dot,
  Monogram,
  Notice,
  SearchField,
  SettingRow,
  Spacer,
  Stack,
  Switch,
  Text,
} from "../lib/ui";
import { loadSkills } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { type HealthCheck, type HealthSnapshot, noticeLook, stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { applyLatest, latestRequests } from "../model/latestRequests";
import { learnWriteCall, readLearnSetting } from "../model/learn";
import type { Listing, Reading } from "../model/listing";
import { memoryBackends, staleMemoryKey } from "../model/memory";
import { loadMemorySearch, type MemoryHit, scheduleMemorySearch } from "../model/memorySearch";
import {
  learnedSkills,
  learnedSkillsAwaitingApproval,
  type SkillOption,
  skillQualifiers,
} from "../model/skills";
import { clockOfDay } from "../model/time";
import { callFailure } from "../verbs/call";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
let reading = $state<Reading<HealthSnapshot> | null>(null);
let lastRead = $state<number | null>(null);
let skills = $state<Listing<SkillOption> | null>(null);
let learn = $state<Reading<boolean> | null>(null);
let learnFailure = $state<Failure | null>(null);
const learnValue = $derived(learn?.ok ? learn.value : false);
let query = $state("");
let found = $state<Listing<MemoryHit> | null>(null);
const startLoad = latestRequests();
const startSkillsLoad = latestRequests();
const startLearnLoad = latestRequests();

const backends = $derived(reading?.ok ? memoryBackends(reading.value) : []);
const staleKey = $derived(staleMemoryKey(daemonOnline, reading));
const learned = $derived(skills?.ok ? learnedSkills(skills.items).length : 0);
const awaiting = $derived(skills?.ok ? learnedSkillsAwaitingApproval(skills.items) : []);
const qualifiers = $derived(skillQualifiers(skills?.ok ? skills.items : []));
const searched = $derived(query.trim());
const memoryColumns: DataColumn[] = $derived([
  { key: "kind", label: t("memory.column.type"), width: "16%" },
  { key: "title", label: t("memory.column.memory"), width: "84%" },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
      void loadLearnedSkills();
      void loadLearn();
    });
  }
});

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

async function load() {
  await applyLatest(
    startLoad,
    () => health.readSnapshot(language),
    (next) => {
      reading = next;
      if (next.ok) {
        lastRead = Date.now();
      }
    },
  );
}

async function loadLearn() {
  await applyLatest(
    startLearnLoad,
    () => readLearnSetting(language),
    (next) => {
      learn = next;
    },
  );
}

async function setLearn(enabled: boolean) {
  learnFailure = await callFailure(learnWriteCall(enabled), language);
  await loadLearn();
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
    <Text as="h2" size="lg" weight={600}>{t("memory.title")}</Text>
    <Text size="md" tone="mu">{t("memory.intro")}</Text>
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
        lead={failureLead(reading.failure, t)}
        detail={failureDetail(reading.failure, t)}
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
    {/if}
  {/if}
  {#if skills !== null}
    {#if !skills.ok}
      <Notice
        lead={failureLead(skills.failure, t)}
        detail={failureDetail(skills.failure, t)}
      />
    {:else}
      <Card grow>
        <Stack direction="column" gap={1} paddingCss="var(--space-10) var(--space-14)">
          <Text size="xs" tone="di">{t("memory.kpi.skills")}</Text>
          <Stack direction="row" gap={2} align="center">
            <Text size="kpi" weight={600} numeric>{learned}</Text>
            <Text size="sm" tone="di">{t("memory.skills.pending", { count: awaiting.length })}</Text>
          </Stack>
        </Stack>
      </Card>
    {/if}
  {/if}
  {#if learn !== null}
    <Stack direction="column" gap={2}>
      <Text size="md" weight={500} tone="mu">{t("memory.recall.title")}</Text>
      <Card flush>
        {#if learnFailure !== null}
          <Stack paddingCss="var(--space-12) var(--space-14)">
            <Notice lead={failureLead(learnFailure, t)} detail={failureDetail(learnFailure, t)} />
          </Stack>
        {/if}
        {#if learn.ok}
          <SettingRow title={t("memory.learn.title")} description={t("memory.learn.intro")}>
            {#snippet control()}
              <Switch checked={learnValue} label={t("memory.learn.title")} onchange={setLearn} />
            {/snippet}
          </SettingRow>
        {:else}
          <Stack paddingCss="var(--space-12) var(--space-14)">
            <Notice
              lead={failureLead(learn.failure, t)}
              detail={failureDetail(learn.failure, t)}
            />
          </Stack>
        {/if}
      </Card>
    </Stack>
  {/if}
  <Card flush>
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
            <Chip size="xs">{hit.kind}</Chip>
          {:else}
            <Text tone="fg" size="sm" truncate>{hit.title}</Text>
          {/if}
        {/snippet}
      </DataTable>
    {/if}
  </Card>
  {#if skills?.ok}
    <Card flush>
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
</Stack>
