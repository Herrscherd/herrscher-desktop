<script lang="ts">
import { onMount } from "svelte";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  inputmode?: "text" | "decimal";
  compact?: boolean;
  focusOnMount?: boolean;
  describedby?: string | undefined;
  onkeydown?: (event: KeyboardEvent) => void;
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
}: Props = $props();

let input: HTMLInputElement | undefined = $state();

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
