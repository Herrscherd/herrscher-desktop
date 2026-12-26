<script lang="ts">
import { useLocale } from "../i18n/context";
import { Badge, Listbox, ListboxOption, Picker, Stack, Text } from "../lib/ui";
import { type ProjectMark, projectMonogram } from "../model/projects";
import { repoShortName, type WorktreeRepo } from "../model/worktrees";

interface Props {
  value: string;
  mark: ProjectMark;
  repos: readonly WorktreeRepo[];
  onselect: (repo: string) => void;
}

let { value, mark, repos, onselect }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
let open = $state(false);
</script>

{#snippet identity()}
  <Stack direction="row" gap={2} align="center">
    <Badge text={projectMonogram(mark)} size={14} fontSize="var(--fs-8)" />
    <Text size="md" weight={500} tone="fg" truncate>{repoShortName(value)}</Text>
  </Stack>
{/snippet}

{#if repos.length < 2}
  {@render identity()}
{:else}
  <Stack direction="row" marginCss="0 0 0 calc(var(--space-8) * -1)">
    <Picker
      variant="ghost"
      label={t("worktrees.repos")}
      triggerLabel={t("worktrees.repo", { repo: value })}
      bind:open
      width={260}
      chevron={false}
      align="start"
    >
      {#snippet content()}
        {@render identity()}
      {/snippet}
      {#snippet panel({ close })}
        <Listbox id={`${uid}-list`} label={t("worktrees.repos")} tabbable>
          {#each repos as { repo, rows }, index (repo)}
            <ListboxOption
              id={`${uid}-option-${index}`}
              {index}
              selected={repo === value}
              onchoose={() => {
                onselect(repo);
                close();
              }}
            >
              <Stack direction="row" gap={2} align="center" grow>
                <Stack grow><Text size="md" tone="fg" truncate>{repo}</Text></Stack>
                <Text size="xs" tone="di" numeric>{rows.length}</Text>
              </Stack>
            </ListboxOption>
          {/each}
        </Listbox>
      {/snippet}
    </Picker>
  </Stack>
{/if}
