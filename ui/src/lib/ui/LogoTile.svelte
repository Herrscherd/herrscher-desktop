<script lang="ts">
import type { Snippet } from "svelte";
import { inkOf, markColour } from "./svgIcon";

interface Props {
  size?: 20 | 22 | 24 | 26 | 28 | 30 | 40;
  brand?: string | null;
  well?: "logo" | "strong" | "err";
  ink?: string | undefined;
  ringed?: boolean;
  children: Snippet;
}

let { size = 28, brand = null, well = "logo", ink = undefined, ringed = false, children }: Props = $props();

const tint = $derived.by(() => {
  if (brand === null) {
    return undefined;
  }
  const colour = inkOf(brand) === null ? markColour(brand) : null;
  return colour === null ? "var(--logo-neutral)" : `color-mix(in srgb, ${colour} 14%, transparent)`;
});
</script>

<span class="tile" data-well={well} data-size={size} class:ringed style:color={ink} style:width={`${size}px`} style:height={`${size}px`} style:background={tint}>{@render children()}</span>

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

  .tile[data-well="err"] {
    background: var(--err-wash);
    box-shadow: inset 0 0 0 1px var(--err-tile-edge);
  }

  .tile[data-well="strong"] {
    border-radius: 8px;
    background: var(--strong-fill);
  }

  .tile[data-well="strong"][data-size="24"]:not(.ringed) {
    border-radius: 6px;
    box-shadow: none;
  }

  .tile[data-well="strong"][data-size="20"] {
    border-radius: 5px;
    box-shadow: none;
  }
</style>
