<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { Check } from "./icons";

interface Props {
  pressed: boolean;
  disabled?: boolean;
  title?: string | undefined;
  onclick: () => void;
  children: Snippet;
}

let { pressed, disabled = false, title = undefined, onclick, children }: Props = $props();
</script>

<button type="button" class="choice" aria-pressed={pressed} {disabled} {title} {onclick}>
  {#if pressed}
    <Icon glyph={Check} size={11} strokeWidth={2} />
  {/if}
  {@render children()}
</button>

<style>
  .choice {
    height: var(--size-22);
    padding: 0 var(--space-8);
    border: 0;
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    flex: none;
    max-width: 100%;
    font: 500 var(--fs-11) / 1.45 var(--font);
    font-feature-settings: inherit;
    white-space: nowrap;
    color: var(--mu);
    background: none;
    box-shadow: inset 0 0 0 1px var(--line2);
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out;
  }

  .choice:hover:enabled {
    color: var(--tx);
    background: var(--hover);
  }

  .choice[aria-pressed="true"] {
    color: var(--tx);
    background: var(--tile);
    box-shadow: none;
  }

  .choice[aria-pressed="true"]:hover:enabled {
    background: var(--active);
  }

  .choice:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>
