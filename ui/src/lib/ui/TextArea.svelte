<script lang="ts">
import { onMount } from "svelte";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  focusOnMount?: boolean;
  variant?: "default" | "composer";
  onkeydown?: (event: KeyboardEvent) => void;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  focusOnMount = false,
  variant = "default",
  onkeydown,
}: Props = $props();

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
  data-variant={variant}
  rows={variant === "composer" ? 2 : 3}
  aria-label={label}
  {placeholder}
  bind:value
  {onkeydown}
></textarea>

<style>
  .field {
    display: block;
    width: 100%;
    min-height: 72px;
    max-height: 240px;
    padding: 2px 8px 0;
    border: 0;
    outline: none;
    resize: vertical;
    background: none;
    color: var(--fg);
    font: 13.5px / 1.55 var(--font);
  }

  .field[data-variant="composer"] {
    min-height: 62px;
    padding: 12px 14px 6px;
    resize: none;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
