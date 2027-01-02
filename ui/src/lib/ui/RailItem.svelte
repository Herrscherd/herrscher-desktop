<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  id?: string | undefined;
  glyph?: IconGlyph | undefined;
  svg?: string | undefined;
  label: string;
  active?: boolean;
  popup?: boolean;
  expanded?: boolean | undefined;
  controls?: string | undefined;
  count?: number;
  dot?: boolean;
  own?: boolean;
  dim?: boolean;
  disabled?: boolean;
  blocked?: string | undefined;
  onclick?: () => void;
  oncontextmenu?: (event: MouseEvent) => void;
}

let {
  id,
  glyph,
  svg,
  label,
  active = false,
  popup = false,
  expanded = undefined,
  controls = undefined,
  count = 0,
  dot = false,
  own = false,
  dim = false,
  disabled = false,
  blocked = undefined,
  onclick,
  oncontextmenu,
}: Props = $props();
</script>

<button
  {id}
  class="rail-item"
  class:active
  class:dim
  class:blocked={blocked !== undefined}
  type="button"
  aria-label={label}
  aria-current={active && !popup ? "page" : undefined}
  aria-haspopup={popup ? "dialog" : undefined}
  aria-expanded={expanded}
  aria-controls={controls}
  title={blocked ?? label}
  disabled={disabled || blocked !== undefined}
  {onclick}
  {oncontextmenu}
>
  <Icon {glyph} {svg} size={18} />
  {#if count > 0}
    <span class="count" aria-hidden="true">{count}</span>
  {/if}
  {#if dot}
    <span class="dot" aria-hidden="true"></span>
  {/if}
  {#if own}
    <span class="dot own" aria-hidden="true"></span>
  {/if}
</button>

<style>
  .rail-item {
    position: relative;
    width: 36px;
    height: 36px;
    border: 0;
    border-radius: 9px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    font: inherit;
    color: var(--di);
    background: none;
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out;
  }

  .rail-item.dim:not(:hover) {
    color: var(--rail-add);
  }

  .rail-item:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .rail-item.blocked {
    opacity: 1;
  }

  .rail-item:hover:enabled {
    background: var(--hover);
    color: var(--tx);
  }

  .active {
    background: var(--active);
    color: var(--fg);
  }

  .active::before {
    content: "";
    position: absolute;
    left: -8px;
    top: 10px;
    bottom: 10px;
    width: 2px;
    border-radius: 0 2px 2px 0;
    background: var(--fg);
  }

  .count {
    position: absolute;
    top: 2px;
    right: 1px;
    min-width: 15px;
    height: 15px;
    padding: 0 var(--space-4);
    border-radius: 8px;
    background: var(--pri);
    color: var(--on-pri);
    font-size: var(--fs-9-5);
    font-weight: 600;
    line-height: var(--lh-15);
    text-align: center;
    box-shadow: 0 0 0 2px var(--rail);
  }

  .dot {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--warn);
    box-shadow: 0 0 0 2px var(--rail);
  }
  .dot.own {
    top: auto;
    right: auto;
    bottom: 6px;
    left: 6px;
    background: var(--pri);
  }
</style>
