<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Download, GitFork, Notice, Plus, Stack } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import { loadSkillBoard } from "../model/skillBoard";
import { skillQualifiers } from "../model/skills";
import { importableSkills, type LibraryFilter, libraryFigures, listedSkills, shownSkill, valueOr } from "../model/skillView";
import { clockOfDay } from "../model/time";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsReload from "./SettingsReload.svelte";
import SkillCreateDialog from "./SkillCreateDialog.svelte";
import SkillDetail from "./SkillDetail.svelte";
import SkillFigures from "./SkillFigures.svelte";
import SkillFoundBanner from "./SkillFoundBanner.svelte";
import SkillImportDialog from "./SkillImportDialog.svelte";
import SkillList from "./SkillList.svelte";
import SkillProjectionsCard from "./SkillProjectionsCard.svelte";
import SkillRepoDialog from "./SkillRepoDialog.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const board = daemonResource(() => loadSkillBoard(language), { online: () => daemonOnline });
let filter = $state<LibraryFilter>("all");
let query = $state("");
let chosen = $state<string | null>(null);
let dialog = $state<"import" | "repo" | "create" | null>(null);
const closed = $derived(!daemonOnline || board.value === null);

function close() {
  dialog = null;
}

function showCreated(name: string) {
  filter = "all";
  query = "";
  chosen = name;
}
</script>

<SettingsPage title={t("skills.title")} description={t("skills.intro")} introWidthCss="var(--size-640)" tight gapCss="var(--space-16)">
  {#snippet actions()}
    <Button size="sm" variant="outline" icon={Download} iconSize={13} disabled={closed} onclick={() => { dialog = "import"; }}>{t("skills.open.import")}</Button>
    <Button size="sm" variant="outline" icon={GitFork} iconSize={13} disabled={closed} onclick={() => { dialog = "repo"; }}>{t("skills.open.repo")}</Button>
    <Button size="sm" variant="primary" icon={Plus} iconSize={13} disabled={closed} onclick={() => { dialog = "create"; }}>{t("skills.open.create")}</Button>
  {/snippet}
  <DaemonSection resource={board} loadingKey="skills.loading" offlineKey="skills.offline" staleKey="skills.stale" lineSize="sm">
    {#snippet content(loaded)}
      {@const listed = listedSkills(loaded.shelf.skills, filter, query)}
      {@const shown = shownSkill(chosen, listed)}
      {@const found = importableSkills(loaded)}
      <Stack direction="column" gap={3}>
        <SkillFigures figures={libraryFigures(loaded)} menuTokens={valueOr(loaded.usage, null)?.menuWithoutAgent ?? null} />
        {#if !loaded.proposals.ok}
          <Notice lead={t("skills.proposals.failed", { reason: failureText(loaded.proposals.failure, t) })} />
        {:else if loaded.proposals.value.unreadable.length > 0}
          <Notice lead={t("skills.proposals.unreadable", { names: loaded.proposals.value.unreadable.join(", ") })} />
        {/if}
        {#if !loaded.usage.ok}
          <Notice lead={t("skills.usage.failed", { reason: failureText(loaded.usage.failure, t) })} />
        {:else if loaded.usage.value.partial}
          <Notice lead={t("skills.usage.partial")} />
        {/if}
        {#each loaded.shelf.faults as fault, index (index)}
          <Notice lead={t("skills.fault", { ...fault })} />
        {/each}
        {#if !loaded.found.ok}
          <Notice lead={t("skills.found.failed", { reason: failureText(loaded.found.failure, t) })} />
        {:else if found.length > 0}
          <SkillFoundBanner {found} onreview={() => { dialog = "import"; }} />
        {/if}
      </Stack>
      <Stack direction="row" gap={5} wrap align="start">
        <Stack direction="column" gapCss="var(--space-14)" basisCss="var(--size-380)">
          <SkillList board={loaded} {listed} shown={shown?.name ?? null} bind:filter bind:query onselect={(name) => { chosen = name; }} />
          {#if !loaded.projections.ok}
            <Notice lead={t("skills.projections.failed", { reason: failureText(loaded.projections.failure, t) })} />
          {:else if loaded.projections.value.length > 0}
            <SkillProjectionsCard projections={loaded.projections.value} />
          {/if}
        </Stack>
        {#if shown !== null}
          <Stack direction="column" gap={3} grow basisCss="var(--size-320)" paddingCss="0 0 var(--space-20)">
            {#key shown.name}
              <SkillDetail
                skill={shown}
                board={loaded}
                qualifier={skillQualifiers(loaded.shelf.skills).get(shown.name) ?? ""}
                online={daemonOnline}
                reload={() => board.reload()}
                onimport={() => { dialog = "import"; }}
              />
            {/key}
          </Stack>
        {/if}
      </Stack>
      <Stack direction="row" gap={3} align="center">
        <SettingsReload
          readAt={board.readAt === null ? null : t("skills.lastRead", { time: clockOfDay(board.readAt, language) })}
          disabled={!daemonOnline}
          onreload={() => void board.reload()}
        />
      </Stack>
      {#if dialog === "import"}
        <SkillImportDialog board={loaded} online={daemonOnline} reload={() => board.reload()} onclose={close} />
      {:else if dialog === "repo"}
        <SkillRepoDialog board={loaded} online={daemonOnline} reload={() => board.reload()} onclose={close} />
      {:else if dialog === "create"}
        <SkillCreateDialog board={loaded} online={daemonOnline} reload={() => board.reload()} oncreated={showCreated} onclose={close} />
      {/if}
    {/snippet}
  </DaemonSection>
</SettingsPage>
