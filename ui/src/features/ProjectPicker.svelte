<script lang="ts">
import { useLocale } from "../i18n/context";
import { Listbox, ListboxOption, Monogram, Picker, Stack, Text, TextField } from "../lib/ui";
import { brandInitials } from "../model/agents";
import BrandMark from "./BrandMark.svelte";

interface Props {
  value?: string;
  projects: string[];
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
      <Monogram letter={brandInitials(value)} size="sm" tone="project" />
      <Text tone="fg" size="sm" truncate>{value}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Stack direction="column" gap={2}>
      <Listbox id={listId} label={t("newSession.project")} tabbable>
        {#each projects as project, index (project)}
          <ListboxOption
            id={optionId(index)}
            {index}
            selected={project === value}
            roomy
            onchoose={() => {
              value = project;
              close(true);
            }}
          >
            <BrandMark name={project} size="md" letters={2} reserve />
            <Text tone="fg" size="md" truncate>{project}</Text>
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
