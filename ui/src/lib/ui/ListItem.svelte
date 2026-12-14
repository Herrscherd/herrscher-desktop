<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  active?: boolean;
  dense?: boolean;
  onclick: () => void;
  children: Snippet;
}

let { active = false, dense = false, onclick, children }: Props = $props();
</script>

<button class="item" class:active class:dense type="button" aria-current={active ? "true" : undefined} {onclick}>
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

  .active:hover {
    background: var(--active-hover);
  }
</style>
