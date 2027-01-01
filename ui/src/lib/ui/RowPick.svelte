<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  pressed?: boolean | undefined;
  onclick: () => void;
  children: Snippet;
}

let { label, pressed = undefined, onclick, children }: Props = $props();
</script>

<button type="button" class="row-pick" aria-label={label} aria-pressed={pressed} {onclick}>{@render children()}</button>

<style>
  .row-pick {
    all: unset;
    display: inline-flex;
    min-width: 0;
    cursor: pointer;
  }

  .row-pick::after {
    content: "";
    position: absolute;
    inset: 0;
  }

  .row-pick:focus-visible::after {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
</style>
