<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  shown?: boolean;
  children: Snippet;
}

let { shown = false, children }: Props = $props();
</script>

<span class="reveal" class:shown>{@render children()}</span>

<style>
  .reveal {
    display: inline-flex;
    flex: none;
    transition: opacity var(--motion) ease-out;
  }

  @media (hover: hover) {
    .reveal:not(.shown) {
      opacity: 0;
    }

    :global(tr:hover) .reveal,
    :global(tr:focus-within) .reveal {
      opacity: 1;
    }
  }
</style>
