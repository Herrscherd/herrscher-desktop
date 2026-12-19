<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Chip,
  Kpi,
  ListItem,
  Monogram,
  Notice,
  SearchField,
  Segmented,
  Stack,
  Text,
  TriangleAlert,
  WandSparkles,
} from "../lib/ui";
import { wordInitials } from "../model/agents";
import { loadSkills } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import {
  filterSkills,
  learnedSkillsAwaitingApproval,
  type SkillFilter,
  type SkillOption,
  skillQualifiers,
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
const awaitingReview = $derived(learnedSkillsAwaitingApproval(items).length);
const visible = $derived(filterSkills(items, origin, query));
const qualifiers = $derived(skillQualifiers(items));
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

function sharingLabel(approved: boolean): string {
  return approved ? t("skills.sharing.approved") : t("skills.sharing.private");
}
</script>

<Stack direction="column" gap={6}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg">{t("skills.title")}</Text>
    <Text size="md" tone="mu" maxWidthCss="var(--size-640)">{t("skills.intro")}</Text>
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
      lead={failureLead(library.failure, t)}
      detail={failureDetail(library.failure, t)}
    />
  {:else}
    <Stack direction="row" gap={3}>
      <Kpi
        glyph={WandSparkles}
        label={t("skills.stat.total")}
        value={items.length}
        valueSize="figure"
        hint={t("skills.stat.totalDetail", { learned: learnedCount, installed: installedCount })}
        wrapHint
      />
      <Kpi
        glyph={TriangleAlert}
        glyphTone="warn"
        label={t("skills.stat.review")}
        value={awaitingReview}
        valueSize="figure"
        hint={t("skills.stat.reviewDetail")}
        wrapHint
      />
    </Stack>

    <Stack direction="row" gap={5} align="start" wrap>
      <Stack direction="column" gapCss="var(--space-2)" basisCss="var(--size-380)">
        <Stack direction="row" gap={2} align="center" height="var(--space-30)">
          <SearchField
            bind:value={query}
            label={t("skills.searchLabel")}
            placeholder={t("skills.search")}
            height="var(--space-28)"
          />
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
            <ListItem
              flush
              height="var(--size-52)"
              active={selected?.name === skill.name}
              onclick={() => {
                picked = skill.name;
              }}
            >
              <Stack direction="row" gap={3} align="center" paddingX={1}>
                <Monogram letter={wordInitials(skill.label)} size="lg" tone="skill" tint={skillTint(skill.label)} />
                <Stack direction="column" gapCss="var(--space-3)" grow>
                  <Stack direction="row" gap={2} align="center">
                    <Text weight={500} tone="fg" truncate minWidth="0" dense>{skill.label}</Text>
                    {#if qualifiers.has(skill.name)}
                      <Text size="xs" tone="mu" mono truncate minWidth="0" dense>{qualifiers.get(skill.name)}</Text>
                    {/if}
                    <Chip size="xs" tone={stateTone(skill)}>{stateLabel(skill)}</Chip>
                    {#if !skill.offered}
                      <Chip size="xs" outline>{t("skills.chip.notOffered")}</Chip>
                    {/if}
                  </Stack>
                  <Text size="caption" tone="di" truncate dense>{skill.description}</Text>
                </Stack>
                <Stack direction="column" gap={1} align="end">
                  <Text size="xs" tone="di" dense>{originLabel(skill)}</Text>
                  {#if skill.lastSeen}
                    <Text size="xs" tone="mu" numeric dense wrap="nowrap">{formatDateTime(language, skill.lastSeen)}</Text>
                  {/if}
                </Stack>
              </Stack>
            </ListItem>
          {/each}
        {/if}
      </Stack>

      {#if selected !== null}
        <Stack direction="column" gap={3} grow basisCss="var(--size-320)" paddingCss="0 0 var(--space-20)">
          <Stack direction="row" gap={3} align="center">
            <Monogram letter={wordInitials(selected.label)} size="xl" tone="skill" tint={skillTint(selected.label)} />
            <Stack direction="column" gap={0} grow>
              <Text as="h3" size="subhead" weight={600} tone="fg" truncate>{selected.label}</Text>
              {#if qualifiers.has(selected.name)}
                <Text size="xs" tone="mu" mono truncate>{qualifiers.get(selected.name)}</Text>
              {/if}
              {#if selected.description !== ""}
                <Text size="sm" tone="di" truncate>{selected.description}</Text>
              {/if}
              {#if !selected.offered}
                <Text size="xs" tone="di">{t("skills.notOffered")}</Text>
              {/if}
            </Stack>
            {#if selected.approved !== null}
              <Chip size="xs" tone={selected.approved ? "ok" : "neutral"} outline={!selected.approved}>
                {sharingLabel(selected.approved)}
              </Chip>
            {/if}
          </Stack>
        </Stack>
      {/if}
    </Stack>
  {/if}
</Stack>
