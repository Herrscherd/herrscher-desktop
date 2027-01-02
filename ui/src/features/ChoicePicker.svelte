<script lang="ts">
import { useLocale } from "../i18n/context";
import { Icon, Listbox, ListboxOption, Picker, Text } from "../lib/ui";
import type { IconGlyph } from "../lib/ui/icons";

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
  blocked?: string | undefined;
}

let { value = $bindable(""), label, options, icon, showLabel = false, blocked = undefined }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);
const chosen = $derived(options.find((option) => option.value === value)?.short ?? "");
const triggerLabel = $derived(t("value.labelled", { label, value: chosen }));

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(option: Option, close: () => void) {
  value = option.value;
  close();
}
</script>

<Picker
  variant="ghost"
  label={label}
  triggerLabel={triggerLabel}
  bind:open
  chevron={false}
  triggerGap={showLabel ? 5 : 4}
  align="start"
  {blocked}
>
  {#snippet content()}
    <Icon glyph={icon} size={13} />
    {#if showLabel}
      <Text tone="di" size="sm">{label}</Text>
    {/if}
    <Text tone={showLabel ? "title" : "mu"} size="sm" truncate>{chosen}</Text>
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={label} tabbable>
      {#each options as option, index (option.value)}
        <ListboxOption
          id={optionId(index)}
          {index}
          selected={option.value === value}
          roomy
          onchoose={() => choose(option, close)}
        >
          <Text tone="fg" size="md" truncate>{option.label}</Text>
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>

