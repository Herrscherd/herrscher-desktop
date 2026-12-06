<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { Check } from "./icons";

interface Props {
  id: string;
  selected: boolean;
  active: boolean;
  onchoose: () => void;
  onhover?: () => void;
  children: Snippet;
}

let { id, selected, active, onchoose, onhover, children }: Props = $props();

let element: HTMLButtonElement | undefined = $state();

$effect(() => {
  if (active) {
    element?.scrollIntoView({ block: "nearest" });
  }
});
</script>

<button
  {id}
  bind:this={element}
  type="button"
  class="option"
  class:active
  role="option"
  tabindex="-1"
  aria-selected={selected}
  onclick={onchoose}
  onpointerenter={() => onhover?.()}
>
  <span class="body">{@render children()}</span>
  {#if selected}
    <Icon glyph={Check} size={14} tone="tx" />
  {/if}
</button>

<style>
  .option {
    width: 100%;
    margin: 0;
    padding: 6px 8px;
    border: 0;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 10px;
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
    color: var(--tx);
  }

  .option.active {
    background: var(--active);
  }

  :global(.pop[role="dialog"]:has(:focus-visible)) .option.active {
    box-shadow: inset 0 0 0 1px var(--focus);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
  }
</style>
