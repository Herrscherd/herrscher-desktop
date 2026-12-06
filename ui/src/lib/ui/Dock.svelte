<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  centered?: boolean;
  children: Snippet;
}

let { centered = false, children }: Props = $props();
</script>

<div class="dock" class:centered>{@render children()}</div>

<style>
  .dock {
    width: 100%;
  }

  .centered {
    max-width: 720px;
    margin: 0 auto;
  }

  .centered :global(.composer) {
    margin: 0 0 14px;
  }
</style>
