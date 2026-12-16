<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  id?: string | undefined;
  option?: { selected: boolean } | undefined;
  active?: boolean;
  dense?: boolean;
  flush?: boolean;
  height?: number | undefined;
  size?: "md" | undefined;
  onclick: () => void;
  children: Snippet;
}

let {
  id = undefined,
  option = undefined,
  active = false,
  dense = false,
  flush = false,
  height = undefined,
  size = undefined,
  onclick,
  children,
}: Props = $props();

const optionAttributes = $derived(
  option === undefined ? {} : { role: "option", "aria-selected": option.selected },
);
</script>

<button
  {id}
  {...optionAttributes}
  class="item"
  class:active
  class:dense
  class:flush
  class:md={size === "md"}
  type="button"
  aria-current={active ? "true" : undefined}
  style:min-height={height === undefined ? undefined : `${height}px`}
  {onclick}
>
  {@render children()}
</button>

<style>
  .item {
    display: flex;
    flex-direction: column;
    gap: 0;
    width: calc(100% - 12px);
    margin: 0 6px;
    padding: 8px;
    border: 0;
    border-radius: 8px;
    text-align: left;
    color: inherit;
    font: inherit;
    background: none;
    cursor: pointer;
    transition: background-color var(--motion) ease-out;
  }

  .item.flush {
    width: 100%;
    margin: 0;
  }

  .item:hover {
    background: var(--hover);
  }

  .active {
    background: var(--active);
  }

  .item.dense {
    width: 100%;
    height: 26px;
    margin: 0;
    padding: 0 8px;
    border-radius: 6px;
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  .item.md {
    font-size: 12.5px;
    line-height: 1.45;
  }

  .active:hover {
    background: var(--active-hover);
  }
</style>
