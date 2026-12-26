<script lang="ts" generics="T">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  items: readonly T[];
  itemKey: (item: T) => string;
  item: Snippet<[T]>;
}

let { label, items, itemKey, item }: Props = $props();
</script>

<ul class="list" aria-label={label}>
  {#each items as entry (itemKey(entry))}
    <li class="entry">{@render item(entry)}</li>
  {/each}
</ul>

<style>
  .list {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    max-height: 50vh;
    overflow-y: auto;
    list-style: none;
  }

  .entry {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-8) 0;
  }

  .entry + .entry {
    border-top: 1px solid var(--line);
  }
</style>
