<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  active?: boolean;
  flush?: boolean;
  height?: number | undefined;
  onclick: () => void;
  children: Snippet;
}

let { active = false, flush = false, height = undefined, onclick, children }: Props = $props();
</script>

<button
  class="item"
  class:active
  class:flush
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

  .active:hover {
    background: var(--active-hover);
  }
</style>
