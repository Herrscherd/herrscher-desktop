<script lang="ts">
import type { Snippet } from "svelte";
import { fitHeader } from "./headerFit";

interface Props {
  label: string;
  header: Snippet;
  children: Snippet;
  tightEnd?: boolean;
}

let { label, header, children, tightEnd = false }: Props = $props();
</script>

<main class="pane" aria-label={label}>
  <header class="top" class:tight-end={tightEnd} use:fitHeader>{@render header()}</header>
  {@render children()}
</main>

<style>
  .pane {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .top {
    min-height: 44px;
    padding: 8px 16px;
    box-shadow: inset 0 -1px 0 var(--line);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    flex: none;
    min-width: 0;
  }

  .top.tight-end {
    padding-right: 8px;
  }

  :global(header.top [data-collapsed]) {
    display: none;
  }
</style>
