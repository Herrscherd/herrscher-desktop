<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  conversation: Snippet;
  thread: Snippet;
}

let { conversation, thread }: Props = $props();

const narrowestPair = 780;
let width = $state(0);
const threadOnly = $derived(width > 0 && width < narrowestPair);
</script>

<div class="split" class:threadOnly bind:clientWidth={width}>
  <div class="conversation">{@render conversation()}</div>
  {@render thread()}
</div>

<style>
  .split {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
  }

  .conversation {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-width: var(--size-440);
    min-height: 0;
  }

  .threadOnly .conversation {
    display: none;
  }

  .threadOnly > :global(aside) {
    flex: 1 1 auto;
    border-left: 0;
  }
</style>
