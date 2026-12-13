<script lang="ts">
import type { IconGlyph } from "./icons";
import type { Tone } from "./tone";

interface Props {
  glyph: IconGlyph;
  size?: 10 | 11 | 12 | 13 | 14 | 15 | 16 | 18 | 20 | 32;
  tone?: Tone;
  spin?: boolean;
  tight?: "start" | "both" | undefined;
  label?: string;
}

let { glyph: Glyph, size = 16, tone, spin = false, tight = undefined, label }: Props = $props();
</script>

{#if label === undefined}
  <span class="icon" class:spin data-tight={tight} data-tone={tone} aria-hidden="true">
    <Glyph {size} strokeWidth={1.75} />
  </span>
{:else}
  <span class="icon" class:spin data-tight={tight} data-tone={tone} role="img" aria-label={label}>
    <Glyph {size} strokeWidth={1.75} />
  </span>
{/if}

<style>
  .icon {
    display: inline-flex;
    flex: none;
    line-height: 0;
  }

  .spin {
    animation: spin 1s linear infinite;
  }

  .icon[data-tight="start"] {
    margin-left: -2px;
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
