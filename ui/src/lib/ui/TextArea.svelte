<script lang="ts">
import { onMount, type Snippet } from "svelte";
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
  resting?: Snippet | undefined;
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
  resting = undefined,
}: Props = $props();

const rowsOf = { default: 3, composer: 2, inline: 1 };

let field: HTMLTextAreaElement | undefined = $state();

function leave() {
  field?.scrollTo({ top: 0 });
  onblur?.();
}

onMount(() => {
  if (focusOnMount) {
    field?.focus();
  }
});
</script>

{#snippet input()}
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
  onblur={leave}
></textarea>
{/snippet}

{#if resting === undefined}
  {@render input()}
{:else}
  <div class="layered" class:filled={value !== ""}>
    {@render input()}
    <div class="resting" data-variant={variant} aria-hidden="true">{@render resting()}</div>
  </div>
{/if}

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
    min-height: var(--size-62);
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

  :is(.field, .resting)[data-variant="composer"] {
    padding: var(--space-12) var(--space-14) var(--space-6);
  }

  .layered {
    position: relative;
  }

  .resting {
    position: absolute;
    inset: 0;
    padding: var(--space-2) var(--space-8) 0;
    overflow: hidden;
    pointer-events: none;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--fg);
    font: var(--fs-13-5) / 1.55 var(--font);
  }

  .layered.filled .field:not(:focus) {
    color: transparent;
  }

  .layered:not(.filled) .resting,
  .field:focus + .resting {
    display: none;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
