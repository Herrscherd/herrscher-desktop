<script lang="ts" generics="Item">
import type { Snippet } from "svelte";
import { growingSlices } from "./slices.svelte";

interface Props {
  items: Item[];
  row: Snippet<[Item]>;
}

let { items, row }: Props = $props();

const slices = growingSlices(() => items.length);
</script>

{#each items.slice(0, slices.shown) as item, index (index)}
  {@render row(item)}
{/each}
