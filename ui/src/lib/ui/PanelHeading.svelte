<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
  aside?: Snippet | undefined;
}

let { children, aside }: Props = $props();
</script>

<div class="heading">
  <div class="title">{@render children()}</div>
  {#if aside !== undefined}
    {@render aside()}
  {/if}
</div>

<style>
  .heading {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px 3px;
  }

  .title {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
  }
</style>
