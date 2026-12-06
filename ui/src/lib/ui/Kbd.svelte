<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<kbd class="kbd">{@render children()}</kbd>

<style>
  .kbd {
    height: 17px;
    min-width: 17px;
    padding: 0 4px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    background: var(--kbd);
    box-shadow: inset 0 -1px 0 var(--kbd-edge);
    font: 500 10px var(--mono);
    color: var(--mu);
  }
</style>
