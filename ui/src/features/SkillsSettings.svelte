<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Chip,
  ListItem,
  Monogram,
  Notice,
  SearchField,
  Segmented,
  Stack,
  Text,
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

function lastUsed(skill: SkillOption): string {
  if (skill.lastSeen === "") {
    return t("skills.neverSeen");
  }
  return t("skills.seen", { time: formatDateTime(language, skill.lastSeen) });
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
      <Card>
        <Stack direction="column" gap={1}>
          <Text size="xs" tone="di">{t("skills.stat.total")}</Text>
          <Text size="kpi" weight={600} tone="fg" numeric>{items.length}</Text>
          <Text size="sm" tone="di">{t("skills.stat.totalDetail", { learned: learnedCount, installed: installedCount })}</Text>
        </Stack>
      </Card>
      <Card>
        <Stack direction="column" gap={1}>
          <Text size="xs" tone="di">{t("skills.stat.approved")}</Text>
          <Text size="kpi" weight={600} tone="fg" numeric>{approvedCount}</Text>
          <Text size="sm" tone="di">{t("skills.stat.approvedDetail")}</Text>
        </Stack>
      </Card>
    </Stack>

    <Stack direction="row" gap={2} align="center">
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
      <Stack direction="row" gap={5} align="start" wrap>
        <Stack direction="column" basisCss="380px">
          <Card>
            <Stack direction="column" gap={1}>
              {#each visible as skill (skill.name)}
                <ListItem active={selected?.name === skill.name} onclick={() => { picked = skill.name; }}>
                  <Stack direction="row" gap={3} align="center" height={36}>
                    <Monogram letter={skillInitials(skill.name)} size="lg" tone="skill" tint={skillTint(skill.name)} />
                    <Stack direction="column" grow>
                      <Text size="sm" tone="fg" weight={500} mono truncate>{skill.name}</Text>
                      <Text size="xs" tone="di" truncate>{skill.description}</Text>
                    </Stack>
                    <Stack direction="column" align="end">
                      <Chip size="xs">{originLabel(skill)}</Chip>
                      <Text size="xs" tone="di" wrap="nowrap">{stateLabel(skill)}</Text>
                    </Stack>
                  </Stack>
                </ListItem>
              {/each}
            </Stack>
          </Card>
        </Stack>

        {#if selected !== null}
          <Stack direction="column" grow>
            <Card>
              <Stack direction="column" gap={3}>
                <Text as="h3" weight={600} mono>{selected.name}</Text>
                {#if selected.description !== ""}
                  <Text size="sm" tone="mu">{selected.description}</Text>
                {/if}
                <Stack direction="column" gap={2}>
                  <Text size="xs" tone="di">{t("skills.detail.origin")}: {originLabel(selected)}</Text>
                  <Text size="xs" tone="di">{t("skills.detail.state")}: {stateLabel(selected)}</Text>
                  <Text size="xs" tone="di">
                    {t("skills.detail.sharing")}: {selected.approved ? t("skills.sharing.approved") : t("skills.sharing.private")}
                  </Text>
                  <Text size="xs" tone="di">{t("skills.detail.seen")}: {lastUsed(selected)}</Text>
                  {#if selected.path !== ""}
                    <Text size="xs" tone="di" mono truncate>{t("skills.detail.path")}: {selected.path}</Text>
                  {/if}
                </Stack>
              </Stack>
            </Card>
          </Stack>
        {/if}
      </Stack>
    {/if}
  {/if}
</Stack>

