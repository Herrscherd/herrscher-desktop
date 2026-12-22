<script lang="ts">
import { type Snippet, untrack } from "svelte";
import type { Fidable } from "./fid";
import { itemsInView } from "./gridRows";

interface Props extends Fidable {
  label: string;
  columnMin: number;
  items?: readonly unknown[];
  listing?: unknown;
  onend?: (() => void) | undefined;
  onlook?: ((from: number, to: number) => void) | undefined;
  children: Snippet;
}

let { label, columnMin, items = [], listing = undefined, onend, onlook, children, fid = undefined }: Props = $props();

const nearEndPx = 400;

let grid = $state<HTMLElement>();
let listed = untrack(() => listing);

function report() {
  if (grid === undefined || items.length === 0 || grid.scrollHeight === 0) {
    return;
  }
  const bottom = grid.scrollTop + grid.clientHeight;
  const style = getComputedStyle(grid);
  const { from, to } = itemsInView({
    top: grid.scrollTop,
    height: grid.clientHeight,
    scrollHeight: grid.scrollHeight,
    paddingTop: Number.parseFloat(style.paddingTop),
    paddingBottom: Number.parseFloat(style.paddingBottom),
    rowGap: Number.parseFloat(style.rowGap),
    columns: style.gridTemplateColumns.split(" ").length,
    count: items.length,
  });
  onlook?.(from, to);
  if (grid.scrollHeight - bottom < nearEndPx) {
    onend?.();
  }
}

$effect(() => {
  if (grid !== undefined && listing !== listed) {
    listed = listing;
    grid.scrollTop = 0;
  }
});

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
