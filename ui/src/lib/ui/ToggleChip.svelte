<script lang="ts">
import type { Snippet } from "svelte";
import Kbd from "./Kbd.svelte";

interface Props {
  label: string;
  pressed: boolean;
  keys: readonly string[];
  onclick: () => void;
  children: Snippet;
}

let { label, pressed, keys, onclick, children }: Props = $props();
</script>

<button type="button" class="toggle-chip" aria-label={label} aria-pressed={pressed} {onclick}>
  <span aria-hidden="true">{@render children()}</span>
  <span class="keys" aria-hidden="true">
    {#each keys as key (key)}
      <Kbd>{key}</Kbd>
    {/each}
  </span>
</button>

<style>
  .toggle-chip {
    height: 24px;
    padding: 0 6px;
    border: 0;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    background: none;
    color: var(--di);
    font: inherit;
    font-size: 11.5px;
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
    background: rgba(255, 255, 255, 0.06);
  }

  .toggle-chip:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--focus);
  }

  .keys {
    display: inline-flex;
    gap: 2px;
  }
</style>
