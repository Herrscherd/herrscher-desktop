<script lang="ts">
import { Icon, Radio, SvgMark } from "../lib/ui";
import type { Tone } from "../lib/ui/tone";

interface Props {
  svg: string | null;
  size: 11 | 12 | 14 | 15;
  tone?: Tone;
  label?: string | undefined;
}

let { svg, size, tone, label }: Props = $props();
</script>

{#if svg === null}
  <Icon glyph={Radio} {size} {tone} label={label} />
{:else}
  <SvgMark {svg} {size} label={label} />
{/if}
