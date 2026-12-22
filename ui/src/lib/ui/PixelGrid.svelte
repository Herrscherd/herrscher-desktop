<script lang="ts">
import { type Snippet, untrack } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  columnMin: number;
  items?: readonly unknown[];
  onend?: (() => void) | undefined;
  onlook?: ((from: number, to: number) => void) | undefined;
  children: Snippet;
}

let { label, columnMin, items = [], onend, onlook, children, fid = undefined }: Props = $props();

const nearEndPx = 400;

let grid = $state<HTMLElement>();

function report() {
  if (grid === undefined || items.length === 0 || grid.scrollHeight === 0) {
    return;
  }
  const bottom = grid.scrollTop + grid.clientHeight;
  const itemsPerPx = items.length / grid.scrollHeight;
  onlook?.(Math.floor(grid.scrollTop * itemsPerPx), Math.ceil(bottom * itemsPerPx));
  if (grid.scrollHeight - bottom < nearEndPx) {
    onend?.();
  }
}

$effect(() => {
  if (items.length > 0) {
    untrack(report);
  }
});

$effect(() => {
  if (grid === undefined) {
    return;
  }
  const resizes = new ResizeObserver(report);
  resizes.observe(grid);
  return () => resizes.disconnect();
});
</script>

<section bind:this={grid} class="grid" aria-label={label} style:--column-min="{columnMin}px" data-fid={fid} onscroll={report}>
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
