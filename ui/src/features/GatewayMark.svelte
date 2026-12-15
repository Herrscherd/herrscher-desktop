<script lang="ts">
import { Icon, Radio } from "../lib/ui";
import { svgDataUrl } from "../lib/ui/svgIcon";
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
  <img class="mark" src={svgDataUrl(svg)} width={size} height={size} alt="" />
{/if}

<style>
  .mark {
    display: block;
    flex: none;
  }
</style>
