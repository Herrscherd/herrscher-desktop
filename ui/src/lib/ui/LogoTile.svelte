<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  size?: 22 | 26 | 28 | 30;
  children: Snippet;
}

let { size = 28, children }: Props = $props();
</script>

<span class="tile" style:width={`${size}px`} style:height={`${size}px`}>{@render children()}</span>

<style>
  .tile {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
    background: var(--logo-well);
    box-shadow: inset 0 0 0 1px var(--line);
  }
</style>
