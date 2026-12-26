<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Chip,
  DashedNote,
  Field,
  Fields,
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
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { formatDateTime } from "../model/format";
import {
  filterSkills,
  learnedSkillsAwaitingApproval,
  type SkillFilter,
  type SkillOption,
  skillOriginText,
  skillQualifiers,
  skillStateKey,
  skillTint,
} from "../model/skills";
import { clockOfDay } from "../model/time";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsReload from "./SettingsReload.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const library = daemonResource(() => loadSkills(language).then(readingOfListing), { online: () => daemonOnline });
let origin = $state<SkillFilter>("all");
let query = $state("");
let picked = $state<string | null>(null);

const items = $derived(library.value ?? []);
const learnedCount = $derived(items.filter((skill) => skill.origin === "learned").length);
const installedCount = $derived(items.filter((skill) => skill.origin === "installed").length);
const awaitingReview = $derived(learnedSkillsAwaitingApproval(items).length);
const visible = $derived(filterSkills(items, origin, query));
const qualifiers = $derived(skillQualifiers(items));
const selected = $derived(visible.find((skill) => skill.name === picked) ?? visible[0] ?? null);
const filterOptions = $derived<{ value: SkillFilter; label: string }[]>([
  { value: "all", label: t("skills.filter.all") },
  { value: "learned", label: t("skills.filter.learned") },
  { value: "installed", label: t("skills.filter.installed") },
]);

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

<SettingsPage title={t("skills.title")} description={t("skills.intro")}>
  {#snippet actions()}
    <SettingsReload
      readAt={library.readAt === null ? null : t("skills.lastRead", { time: clockOfDay(library.readAt, language) })}
      disabled={!daemonOnline}
      onreload={() => void library.reload()}
    />
  {/snippet}
  {#if library.stale}
    <Notice lead={t("skills.stale")} />
  {/if}

  <DaemonSection resource={library} loadingKey="skills.loading" offlineKey="skills.offline">
  {#snippet content()}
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
          <DashedNote>{items.length === 0 ? t("skills.none") : t("skills.noMatch")}</DashedNote>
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
                <Stack direction="column" gap={1} align="end" minWidthCss="max-content" fid="skill-meta">
                  <Text size="xs" tone="di" dense wrap="nowrap">{skillOriginText(skill.origin, t)}</Text>
                  {#if skill.lastSeen}
                    <Text size="xs" tone="mu" numeric dense wrap="nowrap" fid="skill-date">{formatDateTime(language, skill.lastSeen)}</Text>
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
                <Text size="sm" tone="di">{selected.description}</Text>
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
          <Fields title={t("skills.details")}>
            <Field variant="row" term={t("skills.field.state")}>
              <Chip size="xs" tone={stateTone(selected)}>{stateLabel(selected)}</Chip>
            </Field>
            {#if selected.origin !== ""}
              <Field variant="row" term={t("skills.field.origin")}>{skillOriginText(selected.origin, t)}</Field>
            {/if}
            {#if selected.owner !== ""}
              <Field variant="row" term={t("skills.field.agent")}>{selected.owner}</Field>
            {/if}
            {#if selected.lastSeen !== null}
              <Field variant="row" term={t("skills.field.lastUsed")}>{formatDateTime(language, selected.lastSeen)}</Field>
            {/if}
            {#if selected.path !== ""}
              <Field variant="row" term={t("skills.field.path")}>
                <Text size="sm" mono truncate title={selected.path} fid="skill-detail-path">{selected.path}</Text>
              </Field>
            {/if}
          </Fields>
        </Stack>
      {/if}
    </Stack>
  {/snippet}
  </DaemonSection>
</SettingsPage>
