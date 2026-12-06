<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div class="group">{@render children()}</div>

<style>
  .group {
    margin-left: 6px;
    padding-left: 12px;
    border-left: 1px solid var(--line2);
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
</style>
