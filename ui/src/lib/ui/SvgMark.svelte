<script lang="ts">
import { inkColour, isInkMark, svgDataUrl } from "./svgIcon";

interface Props {
  svg: string;
  size: number;
  label?: string | undefined;
}

let { svg, size, label = "" }: Props = $props();

const source = $derived(svgDataUrl(svg));
const named = $derived(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label });
</script>

{#if isInkMark(svg)}
  <span class="ink" style:width="{size}px" style:height="{size}px" style:--mark={`url("${source}")`} style:background={inkColour(svg)} {...named}></span>
{:else}
  <img class="mark" src={source} width={size} height={size} alt={label} />
{/if}

<style>
  .mark,
  .ink {
    display: block;
    flex: none;
  }

  .ink {
    mask: var(--mark) center / 100% 100% no-repeat;
    -webkit-mask: var(--mark) center / 100% 100% no-repeat;
  }
</style>
