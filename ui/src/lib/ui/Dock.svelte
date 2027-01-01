<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div class="dock"><div class="lane">{@render children()}</div></div>

<style>
  .dock {
    flex: none;
    padding: var(--space-10) var(--space-24) var(--space-14);
  }

  .lane {
    position: relative;
    max-width: 720px;
    margin: 0 auto;
  }
</style>
