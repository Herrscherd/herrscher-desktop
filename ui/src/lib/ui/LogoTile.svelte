<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  size?: "sm" | "md";
  children: Snippet;
}

let { size = "md", children }: Props = $props();
</script>

<span class="tile" data-size={size}>{@render children()}</span>

<style>
  .tile {
    width: 28px;
    height: 28px;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
    background: var(--logo-well);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .tile[data-size="sm"] {
    width: var(--size-22);
    height: var(--size-22);
  }
</style>
