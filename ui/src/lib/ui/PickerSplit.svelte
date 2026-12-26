<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  side: Snippet;
  children: Snippet;
  sideWidth?: string;
}

let { side, children, sideWidth = "var(--size-132)" }: Props = $props();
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
    border-right: 1px solid var(--line);
    background: var(--foot);
  }

  .main {
    min-width: 0;
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
  }
</style>
