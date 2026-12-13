<script lang="ts">
import { Icon, Listbox, ListboxOption, Picker, Text } from "../lib/ui";
import type { IconGlyph } from "../lib/ui/icons";
import { initialActive, listboxKeyAction, moveActive } from "../model/listbox";

interface Option {
  value: string;
  label: string;
  short: string;
}

interface Props {
  value?: string;
  label: string;
  options: Option[];
  icon: IconGlyph;
  showLabel?: boolean;
}

let { value = $bindable(""), label, options, icon, showLabel = false }: Props = $props();

const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);
let active = $state(-1);
const selectedIndex = $derived(options.findIndex((option) => option.value === value));
const chosen = $derived(options.find((option) => option.value === value)?.short ?? "");
const triggerLabel = $derived(`${label}: ${chosen}`);
const activeId = $derived(active >= 0 && active < options.length ? optionId(active) : undefined);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(option: Option, close: (restoreFocus: boolean) => void) {
  value = option.value;
  close(true);
}

function onkey(event: KeyboardEvent, close: (restoreFocus: boolean) => void) {
  if (event.target instanceof HTMLButtonElement) {
    return;
  }
  const action = listboxKeyAction(event.key);
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "choose") {
    const option = options[active];
    if (option !== undefined) {
      choose(option, close);
    }
    return;
  }
  active = moveActive(options.length, active, action);
}
</script>

<Picker
  chevronSize={12}
  variant="ghost"
  label={label}
  triggerLabel={triggerLabel}
  bind:open
  chevron={false}
  triggerGap={showLabel ? 5 : undefined}
  align="start"
  onopen={() => {
    active = initialActive(options.length, selectedIndex);
  }}
  onkey={onkey}
>
  {#snippet content()}
    <Icon glyph={icon} size={13} tight={showLabel ? "start" : "both"} />
    {#if showLabel}
      <Text tone="di" size="sm">{label}</Text>
    {/if}
    <Text tone={showLabel ? "title" : "mu"} size="sm" truncate>{chosen}</Text>
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={label} tabbable {activeId}>
      {#each options as option, index (option.value)}
        <ListboxOption
          id={optionId(index)}
          selected={option.value === value}
          active={index === active}
          roomy
          onchoose={() => choose(option, close)}
          onhover={() => {
            active = index;
          }}
        >
          <Text tone="fg" size="md" truncate>{option.label}</Text>
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>

