<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div class="frame">{@render children()}</div>

<style>
  .frame {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    overflow: hidden;
    background: var(--bg);
  }
</style>
