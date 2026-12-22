<script lang="ts">
import { type Snippet, untrack } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  columnMin: number;
  items?: readonly unknown[];
  onend?: (() => void) | undefined;
  children: Snippet;
}

let { label, columnMin, items = [], onend, children, fid = undefined }: Props = $props();

const nearEndPx = 400;

let grid = $state<HTMLElement>();

function askNearEnd() {
  if (
    grid !== undefined &&
    items.length > 0 &&
    grid.scrollHeight - grid.scrollTop - grid.clientHeight < nearEndPx
  ) {
    onend?.();
  }
}

$effect(() => {
  if (items.length > 0) {
    untrack(askNearEnd);
  }
});

$effect(() => {
  if (grid === undefined) {
    return;
  }
  const resizes = new ResizeObserver(askNearEnd);
  resizes.observe(grid);
  return () => resizes.disconnect();
});
</script>

<section bind:this={grid} class="grid" aria-label={label} style:--column-min="{columnMin}px" data-fid={fid} onscroll={askNearEnd}>
  {@render children()}
</section>

<style>
  .grid {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    padding: var(--space-14) var(--space-16);
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--column-min), 1fr));
    grid-auto-rows: min-content;
    gap: var(--space-10);
    overflow-y: auto;
    scrollbar-width: none;
  }
</style>
