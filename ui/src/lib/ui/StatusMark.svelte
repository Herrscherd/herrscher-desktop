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
  spin?: boolean;
  label: string;
}

let { glyph, tone, textTone, spin = false, label }: Props = $props();
</script>

<span class="mark" title={label}>
  <Stack direction="row" gap={2} align="center">
    <Icon {glyph} size={12} {tone} {spin} />
    <span class="label">
      <Text size="xs" tone={textTone}>{label}</Text>
    </span>
  </Stack>
</span>

<style>
  .mark {
    display: block;
  }

  @container data-table (max-width: 800px) {
    .label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
</style>
