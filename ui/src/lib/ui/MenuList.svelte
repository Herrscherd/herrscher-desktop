<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<ul class="list">
  {@render children()}
</ul>

<style>
  .list {
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
