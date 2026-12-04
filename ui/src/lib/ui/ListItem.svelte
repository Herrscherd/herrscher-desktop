<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  active?: boolean;
  onclick: () => void;
  children: Snippet;
}

let { active = false, onclick, children }: Props = $props();
</script>

<button class="item" class:active type="button" aria-current={active ? "true" : undefined} {onclick}>
  {@render children()}
</button>

<style>
  .item {
    display: flex;
    flex-direction: column;
    gap: 1px;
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

  .active:hover {
    background: rgba(255, 255, 255, 0.1);
  }
</style>
