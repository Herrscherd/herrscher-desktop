<script lang="ts">
import { onMount } from "svelte";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  focusOnMount?: boolean;
  variant?: "default" | "composer";
  framed?: boolean;
  onkeydown?: (event: KeyboardEvent) => void;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  focusOnMount = false,
  variant = "default",
  framed = false,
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
  class:framed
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
    padding: var(--space-2) var(--space-8) 0;
    border: 0;
    outline: none;
    resize: vertical;
    background: none;
    color: var(--fg);
    font: var(--fs-13-5) / 1.55 var(--font);
  }

  .field.framed {
    padding: var(--space-6) var(--space-9);
    border-radius: 7px;
    background: var(--field-fill);
    box-shadow: inset 0 0 0 1px var(--input);
  }

  .field[data-variant="composer"] {
    min-height: 62px;
    padding: var(--space-12) var(--space-14) var(--space-6);
    resize: none;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
