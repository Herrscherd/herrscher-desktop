<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  CircleCheck,
  Notice,
  SearchField,
  Segmented,
  SkillDetail,
  SkillRow,
  SkillStat,
  Stack,
  Text,
  WandSparkles,
} from "../lib/ui";
import { loadSkills } from "../model/creation";
import { formatDateTime } from "../model/format";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import {
  filterSkills,
  type SkillFilter,
  type SkillOption,
  skillInitials,
  skillStateKey,
  skillTint,
} from "../model/skills";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let library = $state<Listing<SkillOption> | null>(null);
let lastRead = $state<number | null>(null);
let origin = $state<SkillFilter>("all");
let query = $state("");
let picked = $state<string | null>(null);
const startLoad = latestRequests();

const items = $derived(library?.ok ? library.items : []);
const learnedCount = $derived(items.filter((skill) => skill.origin === "learned").length);
const installedCount = $derived(items.filter((skill) => skill.origin === "installed").length);
const approvedCount = $derived(items.filter((skill) => skill.approved).length);
const visible = $derived(filterSkills(items, origin, query));
const selected = $derived(visible.find((skill) => skill.name === picked) ?? visible[0] ?? null);
const stale = $derived(!daemonOnline && lastRead !== null);
const filterOptions = $derived<{ value: SkillFilter; label: string }[]>([
  { value: "all", label: t("skills.filter.all") },
  { value: "learned", label: t("skills.filter.learned") },
  { value: "installed", label: t("skills.filter.installed") },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

async function load() {
  await applyLatest(
    startLoad,
    () => loadSkills(language),
    (skills) => {
      library = skills;
      if (skills.ok) {
        lastRead = Date.now();
      }
    },
  );
}

function originLabel(skill: SkillOption): string {
  if (skill.origin === "learned") {
    return t("skills.origin.learned");
  }
  if (skill.origin === "installed") {
    return t("skills.origin.installed");
  }
  return skill.origin;
}

function stateLabel(skill: SkillOption): string {
  return t(skillStateKey(skill.state));
}

function stateTone(skill: SkillOption): "ok" | "warn" | "neutral" {
  if (skill.state === "stale") {
    return "warn";
  }
  if (skill.state === "" || skill.state === "active") {
    return "ok";
  }
  return "neutral";
}

function sharingLabel(skill: SkillOption): string {
  return skill.approved ? t("skills.sharing.approved") : t("skills.sharing.private");
}

function lastUsed(skill: SkillOption): string {
  if (skill.lastSeen === "") {
    return t("skills.neverSeen");
  }
  return t("skills.seen", { time: formatDateTime(language, skill.lastSeen) });
}

function lastSeenShort(skill: SkillOption): string {
  if (skill.lastSeen === "") {
    return t("skills.neverSeen");
  }
  return formatDateTime(language, skill.lastSeen);
}

function factsOf(skill: SkillOption): { label: string; value: string; mono?: boolean }[] {
  const facts: { label: string; value: string; mono?: boolean }[] = [
    { label: t("skills.detail.origin"), value: originLabel(skill) },
    { label: t("skills.detail.state"), value: stateLabel(skill) },
    { label: t("skills.detail.sharing"), value: sharingLabel(skill) },
    { label: t("skills.detail.seen"), value: lastUsed(skill) },
  ];
  if (skill.path !== "") {
    facts.push({ label: t("skills.detail.path"), value: skill.path, mono: true });
  }
  return facts;
}
</script>

<Stack direction="column" gap={6}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg">{t("skills.title")}</Text>
    <Text size="md" tone="mu">{t("skills.intro")}</Text>
  </Stack>

  {#if stale}
    <Notice lead={t("skills.stale")} />
  {/if}
  <Stack direction="row" gap={3} align="center">
    {#if lastRead !== null}
      <Text size="xs" tone="di" numeric>{t("skills.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
    {/if}
    <Button variant="ghost" size="sm" disabled={!daemonOnline} onclick={load}>{t("skills.reload")}</Button>
  </Stack>

  {#if library === null}
    <Text tone="di">{daemonOnline ? t("skills.loading") : t("skills.offline")}</Text>
  {:else if !library.ok}
    <Notice
      lead={t(`failure.${library.failure.code}`)}
      detail={library.failure.detail === "" ? t("daemon.noDetail") : library.failure.detail}
    />
  {:else}
    <Stack direction="row" gap={3}>
      <SkillStat
        glyph={WandSparkles}
        tone="ok"
        label={t("skills.stat.total")}
        value={items.length}
        detail={t("skills.stat.totalDetail", { learned: learnedCount, installed: installedCount })}
      />
      <SkillStat
        glyph={CircleCheck}
        tone="info"
        label={t("skills.stat.approved")}
        value={approvedCount}
        detail={t("skills.stat.approvedDetail")}
      />
    </Stack>

    <Stack direction="row" gap={5} align="start" wrap>
      <Stack direction="column" gap={0} basisCss="380px">
        <Stack direction="row" gap={2} align="center" height={30}>
          <SearchField bind:value={query} label={t("skills.searchLabel")} placeholder={t("skills.search")} />
          <Segmented
            label={t("skills.filter.label")}
            options={filterOptions}
            value={origin}
            onselect={(option) => {
              origin = option;
            }}
          />
        </Stack>

        {#if visible.length === 0}
          <Text size="xs" tone="di">{items.length === 0 ? t("skills.none") : t("skills.noMatch")}</Text>
        {:else}
          {#each visible as skill (skill.name)}
            <SkillRow
              name={skill.name}
              description={skill.description}
              letter={skillInitials(skill.name)}
              tint={skillTint(skill.name)}
              active={selected?.name === skill.name}
              stateLabel={stateLabel(skill)}
              stateTone={stateTone(skill)}
              originLabel={originLabel(skill)}
              seen={lastSeenShort(skill)}
              onpick={() => {
                picked = skill.name;
              }}
            />
          {/each}
        {/if}
      </Stack>

      {#if selected !== null}
        <SkillDetail
          letter={skillInitials(selected.name)}
          tint={skillTint(selected.name)}
          name={selected.name}
          description={selected.description}
          sharingLabel={sharingLabel(selected)}
          approved={selected.approved}
          panelTitle={t("skills.facts.title")}
          panelSource={t("skills.facts.source")}
          facts={factsOf(selected)}
        />
      {/if}
    </Stack>
  {/if}
</Stack>
