<script lang="ts">
import { useLocale } from "../i18n/context";
import { Listbox, ListboxOption, Monogram, Picker, Stack, Text, TextField } from "../lib/ui";
import { type ProjectMark, projectMarkOf, projectMonogram } from "../model/projects";

interface Props {
  value?: string;
  projects: ProjectMark[];
}

let { value = $bindable(""), projects }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

const triggerLabel = $derived(value === "" ? t("newSession.projectChoose") : value);
const chosenMark = $derived(projectMarkOf(value, projects));
</script>

<Picker
  chevronSize={12}
  label={t("newSession.project")}
  triggerLabel={triggerLabel}
  bind:open
  width={300}
  align="start"
>
  {#snippet content()}
    {#if value === ""}
      <Text tone="di" size="sm" truncate>{t("newSession.projectChoose")}</Text>
    {:else}
      <Monogram letter={projectMonogram(chosenMark)} size="sm" tone="project" />
      <Text tone="fg" size="sm" truncate>{value}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Stack direction="column" gap={2}>
      <Listbox id={listId} label={t("newSession.project")} tabbable>
        {#each projects as project, index (project.name)}
          <ListboxOption
            id={optionId(index)}
            {index}
            selected={project.name === value}
            roomy
            onchoose={() => {
              value = project.name;
              close(true);
            }}
          >
            <Monogram letter={projectMonogram(project)} />
            <Text tone="fg" size="md" truncate>{project.name}</Text>
          </ListboxOption>
        {/each}
      </Listbox>
      <TextField
        bind:value
        label={t("newSession.project")}
        placeholder={t("newSession.projectChoose")}
        compact
      />
    </Stack>
  {/snippet}
</Picker>
