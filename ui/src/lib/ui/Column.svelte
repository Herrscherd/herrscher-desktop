<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  width?: 560 | 680 | 720 | 840 | "full";
  paddingCss?: string | undefined;
  children: Snippet;
}

let { width = 720, paddingCss = undefined, children }: Props = $props();
</script>

<div
  class="column"
  style:max-width={width === "full" ? "none" : `${width}px`}
  style:padding={paddingCss}>{@render children()}</div>

<style>
  .column {
    width: 100%;
    margin: 0 auto;
    padding: var(--space-20) var(--space-24) var(--space-16);
    display: flex;
    flex-direction: column;
    gap: var(--space-14);
  }
</style>
