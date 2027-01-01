<script lang="ts">
import { useLocale } from "../i18n/context";
import { DashedNote, SearchField, Segmented, Stack } from "../lib/ui";
import type { SkillBoard } from "../model/skillBoard";
import type { LibrarySkill } from "../model/skillLibrary";
import { skillQualifiers } from "../model/skills";
import { type LibraryFilter, proposalFor, skillFilters } from "../model/skillView";
import SkillRow from "./SkillRow.svelte";

interface Props {
  board: SkillBoard;
  listed: readonly LibrarySkill[];
  shown: string | null;
  filter: LibraryFilter;
  query: string;
  onselect: (name: string) => void;
}

let { board, listed, shown, filter = $bindable(), query = $bindable(), onselect }: Props = $props();

const { t } = useLocale();
const qualifiers = $derived(skillQualifiers(board.shelf.skills));
const filters = $derived(skillFilters.map((value) => ({ value, label: t(`skills.filter.${value}`) })));
</script>

<Stack direction="column" gapCss="var(--space-2)">
  <Stack direction="row" gap={2} align="center" wrap minHeight="var(--size-30)" paddingCss="0 var(--space-4)" fid="skill-filters">
    <Stack direction="column" grow basisCss="var(--size-96)">
      <SearchField bind:value={query} iconSize={13} label={t("skills.searchLabel")} placeholder={t("skills.search")} />
    </Stack>
    <Segmented label={t("skills.filter.label")} options={filters} value={filter} onselect={(next) => { filter = next; }} />
  </Stack>
  {#if listed.length === 0}
    <DashedNote>{t(board.shelf.skills.length === 0 ? "skills.none" : "skills.noMatch")}</DashedNote>
  {:else}
    <Stack direction="column" gapCss="var(--space-2)" maxHeight="var(--size-322)" scrollY>
      {#each listed as skill (skill.name)}
        <SkillRow
          {skill}
          qualifier={qualifiers.get(skill.name) ?? ""}
          agents={board.agents}
          proposal={proposalFor(board, skill.name)}
          active={shown === skill.name}
          onclick={() => onselect(skill.name)}
        />
      {/each}
    </Stack>
  {/if}
</Stack>
