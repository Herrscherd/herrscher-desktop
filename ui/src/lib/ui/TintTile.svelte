<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  color: string;
}

let { glyph, color }: Props = $props();
</script>

<span class="tile" style:--tile-color={color}><Icon {glyph} size={15} /></span>

<style>
  .tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: var(--space-28);
    height: var(--space-28);
    border-radius: var(--space-8);
    background: color-mix(in srgb, var(--tile-color) 12%, transparent);
    color: var(--tile-color);
  }
</style>
