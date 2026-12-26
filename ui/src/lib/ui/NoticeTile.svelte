<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import type { NoticeTone } from "./noticeTone";
import type { Tone } from "./tone";

interface Props {
  glyph: IconGlyph;
  tone: NoticeTone;
  ink: Tone;
}

let { glyph, tone, ink }: Props = $props();
</script>

<span class="tile" data-variant={tone}><Icon {glyph} size={14} tone={ink} /></span>

<style>
  .tile {
    --tile-fill: 8%;
    --tile-edge: 22%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 26px;
    height: 26px;
    border-radius: var(--r-sm);
    background: color-mix(in srgb, var(--tile-tint) var(--tile-fill), transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tile-tint) var(--tile-edge), transparent);
  }

  .tile[data-variant="neutral"] {
    background: var(--seg);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .tile[data-variant="warn"] {
    --tile-tint: var(--warn);
    --tile-edge: 25%;
  }

  .tile[data-variant="err"] {
    --tile-tint: var(--ci-failed);
    --tile-edge: 25%;
  }

  .tile[data-variant="ok"] {
    --tile-tint: var(--sage);
  }

  .tile[data-variant="agent"] {
    --tile-tint: var(--agent);
  }
</style>
