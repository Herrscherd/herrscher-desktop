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
    height: 100%;
    overflow: hidden;
    background: var(--bg);
  }
</style>
