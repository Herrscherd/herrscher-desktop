<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  width?: 560 | 680 | 720 | "full";
  children: Snippet;
}

let { width = 720, children }: Props = $props();
</script>

<div class="column" style:max-width={width === "full" ? "none" : `${width}px`}>{@render children()}</div>

<style>
  .column {
    width: 100%;
    margin: 0 auto;
    padding: 20px 24px 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
</style>
