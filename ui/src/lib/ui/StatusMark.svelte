<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import Stack from "./Stack.svelte";
import Text from "./Text.svelte";
import type { Tone } from "./tone";

interface Props {
  glyph: IconGlyph;
  tone: Tone;
  textTone: Tone;
  textSize?: "xs" | "md";
  spin?: boolean;
  label: string;
  compact?: boolean;
}

let { glyph, tone, textTone, textSize = "xs", spin = false, label, compact = false }: Props = $props();
</script>

<span class="mark" title={label}>
  <Stack direction="row" gap={2} align="center">
    <Icon {glyph} size={12} {tone} {spin} />
    <span class="label" class:hidden={compact}>
      <Text size={textSize} tone={textTone}>{label}</Text>
    </span>
  </Stack>
</span>

<style>
  .mark {
    display: block;
  }

  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
