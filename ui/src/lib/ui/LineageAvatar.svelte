<script lang="ts">
import SvgMark from "./SvgMark.svelte";

interface Props {
  letter: string;
  color: string;
  mark?: string | null;
  tone: "info" | "warn" | "di";
}

let { letter, color, mark = null, tone }: Props = $props();
</script>

<span class="avatar">
  {#if mark !== null}
    <span class="tile principal"><SvgMark svg={mark} size={12} /></span>
  {:else}
    <span class="tile" style:background={color}>{letter}</span>
  {/if}
  <span class="dot" data-tone={tone}></span>
</span>

<style>
  .avatar {
    position: relative;
    display: inline-flex;
    flex: none;
    width: 20px;
    height: 20px;
  }

  .tile {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: var(--fs-8);
    color: var(--on-fg);
  }

  .principal {
    background: var(--claude-tile);
    box-shadow: inset 0 0 0 1px var(--claude-edge);
  }

  .dot {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--di);
    box-shadow: 0 0 0 2px var(--sb);
  }

  .dot[data-tone="info"] {
    background: var(--info);
  }

  .dot[data-tone="warn"] {
    background: var(--warn);
  }
</style>
