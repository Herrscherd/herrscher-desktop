<script lang="ts">
import { Listbox, ListboxOption, Picker, Text } from "../lib/ui";

interface Option {
  value: string;
  label: string;
}

interface Props {
  value?: string;
  label: string;
  options: Option[];
  triggerWidth?: number | undefined;
}

let { value = $bindable(""), label, options, triggerWidth }: Props = $props();

const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);
const chosen = $derived(options.find((option) => option.value === value)?.label ?? "");
const triggerLabel = $derived(`${label}: ${chosen}`);
</script>

<Picker label={label} triggerLabel={triggerLabel} bind:open {triggerWidth} chevron={false} align="start">
  {#snippet content()}
    <Text tone="fg" size="sm" truncate>{triggerLabel}</Text>
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={label} tabbable>
      {#each options as option (option.value)}
        <ListboxOption
          id={`${listId}-${option.value}`}
          selected={option.value === value}
          active={false}
          roomy
          onchoose={() => {
            value = option.value;
            close(true);
          }}
        >
          <Text tone="fg" size="md" truncate>{option.label}</Text>
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>
