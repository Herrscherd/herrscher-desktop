<script lang="ts">
import { inkOf, svgDataUrl } from "./svgIcon";

interface Props {
  svg: string;
  size: number;
  label?: string | undefined;
}

let { svg, size, label = "" }: Props = $props();

const ink = $derived(inkOf(svg));
const source = $derived(svgDataUrl(svg));
const named = $derived(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label });
</script>

{#if ink !== null}
  <span class="ink" style:--on-light={ink.onLight} style:--on-dark={ink.onDark} style:width="{size}px" style:height="{size}px" style:--mark={`url("${source}")`} {...named}></span>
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
    background: light-dark(var(--on-light), var(--on-dark));
    mask: var(--mark) center / 100% 100% no-repeat;
    -webkit-mask: var(--mark) center / 100% 100% no-repeat;
  }
</style>
