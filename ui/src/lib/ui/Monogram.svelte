<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  letter?: string;
  glyph?: IconGlyph;
  size?: "sm" | "md";
  tone?: "tile" | "avatar" | "project";
}

let { letter = "", glyph, size = "md", tone = "tile" }: Props = $props();
</script>

<span class="monogram" data-size={size} data-tone={tone} aria-hidden="true">
  {#if glyph === undefined}
    {letter}
  {:else}
    <Icon {glyph} size={10} />
  {/if}
</span>

<style>
  .monogram {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    font: 500 12px / 1 var(--font);
    color: var(--tx);
    background: var(--tile);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .monogram[data-size="sm"] {
    width: 16px;
    height: 16px;
    font-size: 10px;
  }

  .monogram[data-tone="avatar"] {
    color: var(--mu);
    background: var(--avatar);
    box-shadow: inset 0 0 0 1px var(--avatar-edge);
  }

  .monogram[data-tone="project"] {
    border-radius: 4px;
    font: 600 8px / 1 var(--font);
    letter-spacing: 0.02em;
    color: var(--title);
    background: rgba(255, 255, 255, 0.08);
    box-shadow: none;
  }
</style>
