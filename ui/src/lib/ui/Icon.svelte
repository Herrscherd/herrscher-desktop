<script lang="ts">
import type { IconGlyph } from "./icons";
import { svgDataUrl } from "./svgIcon";
import type { Tone } from "./tone";

interface Props {
  glyph?: IconGlyph | undefined;
  svg?: string | undefined;
  size?: 10 | 11 | 12 | 13 | 14 | 15 | 16 | 18 | 20 | 32;
  tone?: Tone;
  spin?: boolean;
  tight?: "start" | "end" | "both" | undefined;
  label?: string;
}

let { glyph: Glyph, svg, size = 16, tone, spin = false, tight = undefined, label }: Props = $props();

const maskImage = $derived(svg === undefined ? "" : `url("${svgDataUrl(svg)}")`);
</script>

{#snippet mark()}
  {#if Glyph !== undefined}
    <Glyph {size} strokeWidth={1.75} />
  {:else}
    <span class="plugin-mark" style:width="{size}px" style:height="{size}px" style:--icon-url={maskImage}></span>
  {/if}
{/snippet}

{#if label === undefined}
  <span class="icon" class:spin data-tight={tight} data-tone={tone} aria-hidden="true">
    {@render mark()}
  </span>
{:else}
  <span class="icon" class:spin data-tight={tight} data-tone={tone} role="img" aria-label={label}>
    {@render mark()}
  </span>
{/if}

<style>
  .icon {
    display: inline-flex;
    flex: none;
    line-height: 0;
  }

  .plugin-mark {
    display: inline-block;
    background: currentColor;
    mask: var(--icon-url) center / contain no-repeat;
    -webkit-mask: var(--icon-url) center / contain no-repeat;
  }

  .spin {
    animation: spin 1s linear infinite;
  }

  .icon[data-tight="start"] {
    margin-left: -2px;
  }

  .icon[data-tight="end"] {
    margin-right: -2px;
  }

  .icon[data-tight="both"] {
    margin-inline: -2px;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spin {
      animation: none;
    }
  }
</style>
