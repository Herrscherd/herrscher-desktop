<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { Images } from "./icons";

interface Props {
  src: string | undefined;
  alt: string;
  natural?: { width: number; height: number } | undefined;
  frame: "card" | "panel" | "thumb";
  children?: Snippet;
}

const bounds: Record<Props["frame"], number> = { card: 64, panel: 128, thumb: 32 };

let { src, alt, natural, frame, children }: Props = $props();

let stored = $state(0);
let storedHeight = $state(0);

const size = $derived(natural ?? { width: stored, height: storedHeight });
const longest = $derived(Math.max(size.width, size.height, 1));
const factor = $derived(bounds[frame] / longest);
const shown = $derived({
  width: Math.round(size.width * factor),
  height: Math.round(size.height * factor),
});
</script>

<span class="stage" data-frame={frame}>
  {#if src !== undefined}
    <img {src} {alt} width={shown.width} height={shown.height} bind:naturalWidth={stored} bind:naturalHeight={storedHeight} class:enlarged={stored <= shown.width} />
  {:else}
    <Icon glyph={Images} size={16} tone="di" label={alt} />
  {/if}
  {@render children?.()}
</span>

<style>
  .stage {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    background-color: var(--bank-stage);
    background-image:
      linear-gradient(45deg, var(--bank-check) 25%, transparent 25%, transparent 75%, var(--bank-check) 75%),
      linear-gradient(45deg, var(--bank-check) 25%, transparent 25%, transparent 75%, var(--bank-check) 75%);
    background-size: 12px 12px;
    background-position:
      0 0,
      6px 6px;
  }

  .stage[data-frame="card"] {
    height: 118px;
  }

  .stage[data-frame="panel"] {
    height: 176px;
    border-radius: 8px;
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .stage[data-frame="thumb"] {
    width: 52px;
    height: 52px;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1px var(--line);
  }

  img {
    display: block;
  }

  img.enlarged {
    image-rendering: pixelated;
  }
</style>
