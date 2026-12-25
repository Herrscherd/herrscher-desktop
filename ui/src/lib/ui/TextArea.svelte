<script lang="ts">
import { onMount } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  value?: string;
  label: string;
  placeholder: string;
  focusOnMount?: boolean;
  variant?: "default" | "composer" | "inline";
  framed?: boolean;
  onkeydown?: (event: KeyboardEvent) => void;
  onblur?: (() => void) | undefined;
}

let {
  fid = undefined,
  value = $bindable(""),
  label,
  placeholder,
  focusOnMount = false,
  variant = "default",
  framed = false,
  onkeydown,
  onblur = undefined,
}: Props = $props();

const rowsOf = { default: 3, composer: 2, inline: 1 };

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
  data-fid={fid}
  class:framed
  data-variant={variant}
  rows={rowsOf[variant]}
  aria-label={label}
  {placeholder}
  bind:value
  {onkeydown}
  {onblur}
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
    field-sizing: content;
    padding: var(--space-6) var(--space-9);
    border-radius: 7px;
    background: var(--field-fill);
    box-shadow: inset 0 0 0 1px var(--input);
    font-size: var(--fs-12-5);
  }

  .field.framed:focus-visible {
    box-shadow:
      inset 0 0 0 1px var(--input),
      0 0 0 2px var(--focus);
  }

  .field[data-variant="composer"] {
    min-height: 62px;
    padding: var(--space-12) var(--space-14) var(--space-6);
    resize: none;
  }

  .field[data-variant="inline"] {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    min-height: 0;
    padding: 0;
    resize: none;
    field-sizing: content;
    font: var(--fs-12) / 1.4 var(--font);
    color: var(--tx);
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
