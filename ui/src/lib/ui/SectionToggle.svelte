<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { ChevronDown, ChevronRight } from "./icons";

interface Props {
  title: string;
  count?: number;
  open?: boolean;
  children: Snippet;
}

let { title, count, open = $bindable(true), children }: Props = $props();
const id = $props.id();
</script>

<section class="section">
  <button
    class="toggle"
    type="button"
    aria-expanded={open}
    aria-controls={id}
    onclick={() => {
      open = !open;
    }}
  >
    <Icon glyph={open ? ChevronDown : ChevronRight} size={12} />
    <span class="title">{title}</span>
    {#if count !== undefined}
      <span class="count">{count}</span>
    {/if}
  </button>
  {#if open}
    <div {id} class="content">{@render children()}</div>
  {/if}
</section>

<style>
  .toggle {
    width: calc(100% - 12px);
    margin: 4px 6px 0;
    height: 26px;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 5px;
    background: none;
    color: var(--di);
    font: 500 11px var(--font);
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out;
  }

  .toggle:hover {
    background: var(--hover);
    color: var(--mu);
  }

  .count {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
</style>
