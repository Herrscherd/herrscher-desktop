<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
  footer: Snippet;
}

let { children, footer }: Props = $props();
</script>

<div class="shell-column">
  <div class="shell-body">{@render children()}</div>
  {@render footer()}
</div>

<style>
  .shell-column {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .shell-body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
</style>
