<script lang="ts">
import { Icon, Radio, SvgMark } from "../lib/ui";
import type { Tone } from "../lib/ui/tone";

interface Props {
  svg: string | null;
  size: 11 | 12 | 14 | 15;
  tone?: Tone;
}

let { svg, size, tone }: Props = $props();
</script>

{#if svg === null}
  <Icon glyph={Radio} {size} {tone} />
{:else}
  <SvgMark {svg} {size} />
{/if}
