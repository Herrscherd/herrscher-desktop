<script lang="ts">
import { useLocale } from "../i18n/context";
import { Listbox, ListboxOption, Monogram, Picker, Stack, Text, TextField } from "../lib/ui";

interface Props {
  value?: string;
  projects: string[];
}

let { value = $bindable(""), projects }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

const triggerLabel = $derived(value === "" ? t("newSession.projectPlaceholder") : value);

function initials(project: string): string {
  return project.slice(0, 2).toUpperCase();
}
</script>

<Picker
  label={t("newSession.project")}
  triggerLabel={triggerLabel}
  bind:open
  width={300}
  triggerWidth={179}
  align="start"
>
  {#snippet content()}
    {#if value === ""}
      <Text tone="di" size="sm" truncate>{t("newSession.projectPlaceholder")}</Text>
    {:else}
      <Monogram letter={initials(value)} size="sm" />
      <Text tone="fg" size="sm" truncate>{value}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Stack direction="column" gap={2}>
      <Listbox id={listId} label={t("newSession.project")} tabbable>
        {#each projects as project (project)}
          <ListboxOption
            id={`${listId}-${project}`}
            selected={project === value}
            active={false}
            roomy
            onchoose={() => {
              value = project;
              close(true);
            }}
          >
            <Monogram letter={initials(project)} />
            <Text tone="fg" size="md" truncate>{project}</Text>
          </ListboxOption>
        {/each}
      </Listbox>
      <TextField
        bind:value
        label={t("newSession.project")}
        placeholder={t("newSession.projectPlaceholder")}
        compact
      />
    </Stack>
  {/snippet}
</Picker>
