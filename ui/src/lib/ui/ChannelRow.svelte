<script lang="ts">
import SvgMark from "./SvgMark.svelte";

interface Props {
  name: string;
  letter: string;
  color: string;
  principal?: boolean;
  mark?: string | null;
  badge?: string;
  text: string;
}

let { name, letter, color, principal = false, mark = null, badge = "", text }: Props = $props();
</script>

<div class="row">
  <div class="gut">
    {#if mark !== null}
      <span class="av principal" aria-hidden="true"><SvgMark svg={mark} size={16} /></span>
    {:else}
      <span class="av" aria-hidden="true" style:background={color}>{letter}</span>
    {/if}
  </div>
  <div class="body">
    <div class="who">
      <span class="name" style:color={principal ? "var(--fg)" : color}>{name}</span>
      {#if badge !== ""}
        <span class="badge">{badge}</span>
      {/if}
    </div>
    <div class="text">{text}</div>
  </div>
</div>

<style>
  .row {
    padding: 8px 0 2px;
  }

  .gut {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  .av {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: 13px;
    color: var(--on-fg);
  }

  .principal {
    background: var(--claude-tile);
    box-shadow: inset 0 0 0 1px var(--claude-edge);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
  }

  .who {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 20px;
  }

  .name {
    font-size: 13px;
    font-weight: 600;
  }

  .badge {
    padding: 0 5px;
    height: 15px;
    line-height: 15px;
    border-radius: 4px;
    background: var(--agent-tint);
    color: var(--agent-soft);
    font-size: 10px;
    font-weight: 600;
  }

  .text {
    font-size: 13px;
    line-height: 1.55;
    color: var(--tx);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
</style>
