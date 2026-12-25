<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<span class="hx">{@render children()}</span>

<style>
  .hx {
    height: 16px;
    padding: 0 var(--space-5);
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    background: var(--agent-tint);
    color: var(--agent-soft);
    font: 500 var(--fs-10) / normal "JetBrains Mono", monospace;
  }
</style>
