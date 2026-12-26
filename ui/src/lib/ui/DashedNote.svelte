<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div class="note">{@render children()}</div>

<style>
  .note {
    min-height: 44px;
    padding: var(--space-8) var(--space-14);
    display: flex;
    align-items: center;
    border-radius: 10px;
    border: 1px dashed var(--line2);
    color: var(--mu);
    font-size: var(--fs-12-5);
  }
</style>
