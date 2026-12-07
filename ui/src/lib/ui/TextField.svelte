<script lang="ts">
import { onMount } from "svelte";
import type { HTMLInputAttributes } from "svelte/elements";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  inputmode?: "text" | "decimal";
  compact?: boolean;
  focusOnMount?: boolean;
  describedby?: string | undefined;
  onkeydown?: (event: KeyboardEvent) => void;
  combobox?: { controls: string; expanded: boolean; activeId: string | undefined } | undefined;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  inputmode = "text",
  compact = false,
  focusOnMount = false,
  describedby,
  onkeydown,
  combobox = undefined,
}: Props = $props();

let input: HTMLInputElement | undefined = $state();

const comboboxAttributes = $derived<HTMLInputAttributes>(
  combobox === undefined
    ? {}
    : {
        role: "combobox",
        "aria-autocomplete": "list",
        "aria-expanded": combobox.expanded,
        "aria-controls": combobox.controls,
        "aria-activedescendant": combobox.activeId,
      },
);

onMount(() => {
  if (focusOnMount) {
    input?.focus();
  }
});
</script>

<input
  bind:this={input}
  class="field"
  class:compact
  type="text"
  autocomplete="off"
  spellcheck="false"
  aria-label={label}
  aria-describedby={describedby}
  {...comboboxAttributes}
  {placeholder}
  {inputmode}
  {onkeydown}
  bind:value
/>

<style>
  .field {
    height: 24px;
    min-width: 0;
    flex: 1 1 auto;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    font: 12.5px / 1 var(--font);
    color: var(--tx);
    background: var(--input);
    outline: none;
  }

  .field.compact {
    flex: 0 0 96px;
  }

  .field::placeholder {
    color: var(--di);
  }

  .field:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
</style>
