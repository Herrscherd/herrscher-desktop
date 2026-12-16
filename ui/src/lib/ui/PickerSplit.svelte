<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  side: Snippet;
  children: Snippet;
  sideWidth?: string;
}

let { side, children, sideWidth = "var(--space-132)" }: Props = $props();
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
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-2);
    border-right: 1px solid var(--line);
  }

  .main {
    min-width: 0;
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }
</style>
