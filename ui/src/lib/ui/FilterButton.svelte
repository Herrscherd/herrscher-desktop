<script lang="ts" generics="Value extends string">
import { tick } from "svelte";
import { useLocale } from "../../i18n/context";
import Button from "./Button.svelte";
import { ChevronDown } from "./icons";
import Listbox from "./Listbox.svelte";
import ListboxOption from "./ListboxOption.svelte";
import { ListboxState } from "./listboxState.svelte";
import Popover from "./Popover.svelte";

interface Option {
  value: Value;
  label: string;
}

interface Props {
  label: string;
  prefix?: string | undefined;
  options: readonly Option[];
  value: Value;
  align?: "start" | "end";
  onselect: (value: Value) => void;
}

let { label, prefix, options, value, align = "start", onselect }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listbox = new ListboxState();
let open = $state(false);
let wrapper: HTMLDivElement | undefined = $state();
const chosen = $derived(options.find((option) => option.value === value)?.label ?? value);

function close() {
  open = false;
}

function toggle() {
  open = !open;
  if (open) {
    listbox.rest("selected");
    void tick().then(() => wrapper?.querySelector<HTMLElement>("[data-autofocus]")?.focus());
  }
}

function choose(option: Option) {
  close();
  wrapper?.querySelector("button")?.focus();
  onselect(option.value);
}
</script>

<Popover bind:wrapper {label} {open} {align} width={220} fixed flush hugging onclose={close}>
  {#snippet trigger()}
    <Button
      size="sm"
      iconEnd={ChevronDown}
      iconEndSize={11}
      label={prefix === undefined ? t("value.labelled", { label, value: chosen }) : `${prefix} ${chosen}`}
      popup="listbox"
      expanded={open}
      controls={`${uid}-list`}
      onclick={toggle}
    >
      {#if prefix !== undefined}
        <span class="prefix">{prefix}</span>
      {/if}
      {chosen}
    </Button>
  {/snippet}
  <div class="options">
    <Listbox id={`${uid}-list`} {label} list={listbox} tabbable>
      {#each options as option, index (option.value)}
        <ListboxOption
          id={`${uid}-${index}`}
          {index}
          compact
          selected={option.value === value}
          onchoose={() => choose(option)}
        >
          <span class="choice">{option.label}</span>
        </ListboxOption>
      {/each}
    </Listbox>
  </div>
</Popover>

<style>
  .prefix {
    color: var(--di);
  }

  .options {
    padding: var(--space-4);
  }

  .choice {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--fs-12-5);
  }
</style>
