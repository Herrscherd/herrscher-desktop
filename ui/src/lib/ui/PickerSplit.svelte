<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  side: Snippet;
  children: Snippet;
}

let { side, children }: Props = $props();
</script>

<div class="split">
  <div class="side">{@render side()}</div>
  <div class="main">{@render children()}</div>
</div>

<style>
  .split {
    display: grid;
    grid-template-columns: 132px minmax(0, 1fr);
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
