<script lang="ts">
import SvgMark from "./SvgMark.svelte";

interface Props {
  letter?: string;
  fill?: string;
  mark?: string | null;
}

let { letter = "", fill = "var(--tx)", mark = null }: Props = $props();
</script>

<span class="turn-avatar" class:principal={mark !== null} style:background={mark === null ? fill : undefined}>
  {#if mark !== null}
    <SvgMark svg={mark} size={16} />
  {:else}
    {letter}
  {/if}
</span>

<style>
  .turn-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    font: 600 var(--fs-13) / 1 var(--font);
    color: var(--on-fg);
  }

  .principal {
    background: var(--claude-tile);
    box-shadow: inset 0 0 0 1px var(--claude-edge);
  }
</style>
