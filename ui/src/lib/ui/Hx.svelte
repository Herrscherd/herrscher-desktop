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
    padding: 0 5px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    background: rgba(167, 139, 250, 0.12);
    color: #c4b5fd;
    font: 500 10px / 1 "JetBrains Mono", monospace;
  }
</style>
