<script lang="ts">
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

export interface ChoiceTile {
  value: string;
  title: string;
  description: string;
  glyph: IconGlyph;
}

interface Props extends Fidable {
  label: string;
  tiles: readonly ChoiceTile[];
  value: string;
  disabled?: boolean;
  onpick: (value: string) => void;
}

let { label, tiles, value, disabled = false, onpick, fid = undefined }: Props = $props();

const group = $props.id();
</script>

<div class="tiles" role="radiogroup" aria-label={label} data-fid={fid}>
  {#each tiles as tile, index (tile.value)}
    <label class="tile" class:on={tile.value === value} class:disabled>
      <input
        class="native"
        type="radio"
        name={group}
        value={tile.value}
        checked={tile.value === value}
        {disabled}
        aria-labelledby="{group}-{index}-title"
        aria-describedby="{group}-{index}-description"
        onchange={() => onpick(tile.value)}
      />
      <span class="glyph"><Icon glyph={tile.glyph} size={14} /></span>
      <span class="body">
        <span class="title" id="{group}-{index}-title">{tile.title}</span>
        <span class="description" id="{group}-{index}-description">{tile.description}</span>
      </span>
      <span class="dot"></span>
    </label>
  {/each}
</div>

<style>
  .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-8);
  }

  .tile {
    position: relative;
    flex: 1 1 0;
    min-width: var(--size-140);
    display: flex;
    gap: var(--space-8);
    padding: var(--space-9) var(--space-10);
    border-radius: var(--r-tile);
    box-shadow: inset 0 0 0 1px var(--line);
    cursor: pointer;
    transition: background-color 150ms ease-out, box-shadow 150ms ease-out;
  }

  .tile:hover:not(.disabled, .on) {
    background: var(--hover);
  }

  .tile.on {
    background: var(--pick-fill);
    box-shadow: inset 0 0 0 1px var(--pick-edge);
  }

  .tile.disabled {
    opacity: 0.45;
    cursor: default;
  }

  .tile:has(.native:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .native {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }

  .glyph {
    flex: none;
    padding-top: var(--space-1);
    color: var(--mu);
  }

  .on .glyph {
    color: var(--pri-soft);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .title {
    font-size: var(--fs-12-5);
    font-weight: 500;
    color: var(--fg);
  }

  .description {
    font-size: var(--fs-11-5);
    color: var(--di);
  }

  .dot {
    flex: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .on .dot {
    box-shadow: inset 0 0 0 4px var(--pri);
  }
</style>
