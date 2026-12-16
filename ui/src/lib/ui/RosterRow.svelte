<script lang="ts">
import SvgMark from "./SvgMark.svelte";

interface Props {
  name: string;
  letter: string;
  color: string;
  principal?: boolean;
  mark?: string | null;
  dot: string;
  detail: string;
}

let { name, letter, color, principal = false, mark = null, dot, detail }: Props = $props();
</script>

<div class="roster">
  <span class="avatar">
    {#if mark !== null}
      <span class="av principal" aria-hidden="true"><SvgMark svg={mark} size={14} /></span>
    {:else}
      <span class="av" aria-hidden="true" style:background={color}>{letter}</span>
    {/if}
    <span class="dot" aria-hidden="true" style:background={dot}></span>
  </span>
  <span class="text">
    <span class="name" style:color={principal ? "var(--fg)" : color}>{name}</span>
    <span class="detail">{detail}</span>
  </span>
</div>

<style>
  .roster {
    height: 40px;
    padding: 0 var(--space-8);
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .avatar {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
  }

  .av {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: var(--fs-11);
    color: var(--on-fg);
  }

  .principal {
    background: var(--claude-tile);
    box-shadow: inset 0 0 0 1px var(--claude-edge);
  }

  .dot {
    position: absolute;
    right: -1px;
    bottom: -1px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--side);
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    line-height: 1.25;
  }

  .name {
    font-size: var(--fs-12-5);
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .detail {
    font-size: var(--fs-11);
    color: var(--di);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
