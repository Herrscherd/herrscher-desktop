<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  side: Snippet;
  children: Snippet;
  sideWidth?: string;
}

let { side, children, sideWidth = "132px" }: Props = $props();
</script>

<div class="split" style:grid-template-columns="{sideWidth} minmax(0, 1fr)">
  <div class="side">{@render side()}</div>
  <div class="main">{@render children()}</div>
</div>

<style>
  .split {
    display: grid;
    min-height: 0;
  }

  .side {
    padding: 4px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    border-right: 1px solid var(--line);
  }

  .main {
    min-width: 0;
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
</style>
