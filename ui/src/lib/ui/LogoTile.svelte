<script lang="ts">
import type { Snippet } from "svelte";
import { inkOf, markColour } from "./svgIcon";

interface Props {
  size?: 22 | 26 | 28 | 30;
  brand?: string | null;
  children: Snippet;
}

let { size = 28, brand = null, children }: Props = $props();

const tint = $derived.by(() => {
  if (brand === null) {
    return undefined;
  }
  const colour = inkOf(brand) === null ? markColour(brand) : null;
  return colour === null ? "var(--logo-neutral)" : `color-mix(in srgb, ${colour} 14%, transparent)`;
});
</script>

<span class="tile" style:width={`${size}px`} style:height={`${size}px`} style:background={tint}>{@render children()}</span>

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
