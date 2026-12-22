<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  columnMin: number;
  onend?: (() => void) | undefined;
  children: Snippet;
}

let { label, columnMin, onend, children, fid = undefined }: Props = $props();

const nearEndPx = 400;

function onscroll(event: Event) {
  const grid = event.currentTarget;
  if (!(grid instanceof HTMLElement)) {
    return;
  }
  if (grid.scrollHeight - grid.scrollTop - grid.clientHeight < nearEndPx) {
    onend?.();
  }
}
</script>

<section class="grid" aria-label={label} style:--column-min="{columnMin}px" data-fid={fid} {onscroll}>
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
