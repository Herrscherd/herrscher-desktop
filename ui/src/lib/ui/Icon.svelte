<script lang="ts">
import type { IconGlyph } from "./icons";
import type { Tone } from "./tone";

interface Props {
  glyph: IconGlyph;
  size?: 11 | 12 | 14 | 16 | 18 | 20 | 32;
  tone?: Tone;
  spin?: boolean;
}

let { glyph: Glyph, size = 16, tone, spin = false }: Props = $props();
</script>

<span class="icon" class:spin data-tone={tone} aria-hidden="true">
  <Glyph {size} strokeWidth={1.75} />
</span>

<style>
  .icon {
    display: inline-flex;
    flex: none;
    line-height: 0;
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
