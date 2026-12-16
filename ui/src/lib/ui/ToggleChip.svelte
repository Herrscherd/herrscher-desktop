<script lang="ts">
import type { Snippet } from "svelte";
import Kbd from "./Kbd.svelte";

interface Props {
  label: string;
  pressed: boolean;
  keys: readonly string[];
  keyshortcuts?: string | undefined;
  onclick: () => void;
  children: Snippet;
}

let { label, pressed, keys, keyshortcuts, onclick, children }: Props = $props();
</script>

<button
  type="button"
  class="toggle-chip"
  aria-label={label}
  aria-pressed={pressed}
  aria-keyshortcuts={keyshortcuts}
  {onclick}
>
  <span aria-hidden="true">{@render children()}</span>
  <span class="keys" data-collapse-at="2" aria-hidden="true">
    {#each keys as key (key)}
      <Kbd>{key}</Kbd>
    {/each}
  </span>
</button>

<style>
  .toggle-chip {
    height: 24px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    gap: var(--space-6);
    flex: none;
    background: none;
    color: var(--di);
    font: inherit;
    font-size: var(--fs-11-5);
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out;
  }

  .toggle-chip:hover {
    color: var(--tx);
  }

  .toggle-chip[aria-pressed="true"] {
    color: var(--tx);
    background: var(--active);
  }

  .keys {
    display: inline-flex;
    gap: var(--space-2);
  }
</style>
