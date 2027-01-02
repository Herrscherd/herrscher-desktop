<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  active?: boolean;
  dense?: boolean;
  flush?: boolean;
  height?: string | undefined;
  roomy?: boolean;
  size?: "md" | undefined;
  blocked?: string | undefined;
  onclick: () => void;
  children: Snippet;
}

let {
  active = false,
  dense = false,
  flush = false,
  height = undefined,
  roomy = false,
  size = undefined,
  blocked = undefined,
  onclick,
  children,
}: Props = $props();
</script>

<button
  class="item"
  class:active
  class:dense
  class:flush
  class:roomy
  class:md={size === "md"}
  type="button"
  aria-current={active ? "true" : undefined}
  style:min-height={height}
  disabled={blocked !== undefined}
  title={blocked}
  {onclick}
>
  {@render children()}
</button>

<style>
  .item {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0;
    width: calc(100% - 12px);
    margin: 0 var(--space-6);
    padding: var(--space-8);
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
    flex: none;
    width: 100%;
    height: 26px;
    margin: 0;
    padding: 0 var(--space-8);
    border-radius: 6px;
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: var(--space-8);
  }

  .item.roomy {
    padding: var(--space-8) var(--space-10);
  }

  .item.md {
    font-size: var(--fs-12-5);
    line-height: 1.45;
  }

  .active:hover {
    background: var(--active-hover);
  }

  .item:focus-visible {
    outline-offset: -2px;
  }

  .item:disabled {
    cursor: default;
  }

  .item:disabled:not(.active) {
    background: none;
  }
</style>
