<script lang="ts">
import type { IconGlyph } from "./icons";
import { svgDataUrl } from "./svgIcon";
import type { Tone } from "./tone";

interface Props {
  glyph?: IconGlyph | undefined;
  svg?: string | undefined;
  size?: 8 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 20 | 21 | 24 | 32;
  tone?: Tone | undefined;
  strokeTone?: "fg" | "mu" | "di" | undefined;
  strokeWidth?: 1.75 | 2 | 2.25 | 2.5;
  spin?: boolean;
  label?: string | undefined;
  title?: string | undefined;
}

let { glyph: Glyph, svg, size = 16, tone, strokeTone, strokeWidth = 1.75, spin = false, label, title }: Props = $props();

const strokeColor = $derived(strokeTone === undefined ? "currentColor" : `var(--${strokeTone})`);
const maskImage = $derived(svg === undefined ? "" : `url("${svgDataUrl(svg)}")`);
</script>

{#snippet mark()}
  {#if Glyph !== undefined}
    <Glyph {size} {strokeWidth} color={strokeColor} />
  {:else}
    <span class="plugin-mark" style:width="{size}px" style:height="{size}px" style:--icon-url={maskImage}></span>
  {/if}
{/snippet}

{#if label === undefined}
  <span class="icon" class:spin data-tone={tone} {title} aria-hidden="true">
    {@render mark()}
  </span>
{:else}
  <span class="icon" class:spin data-tone={tone} {title} role="img" aria-label={label}>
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
