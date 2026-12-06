<script lang="ts">
import { onMount } from "svelte";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  focusOnMount?: boolean;
  onkeydown?: (event: KeyboardEvent) => void;
}

let { value = $bindable(""), label, placeholder, focusOnMount = false, onkeydown }: Props = $props();

let field: HTMLTextAreaElement | undefined = $state();

onMount(() => {
  if (focusOnMount) {
    field?.focus();
  }
});
</script>

<textarea
  bind:this={field}
  class="field"
  rows="3"
  aria-label={label}
  {placeholder}
  bind:value
  {onkeydown}
></textarea>

<style>
  .field {
    width: 100%;
    min-height: 72px;
    max-height: 240px;
    padding: 2px 2px 0;
    border: 0;
    outline: none;
    resize: vertical;
    background: none;
    color: var(--fg);
    font: 13.5px / 1.55 var(--font);
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
