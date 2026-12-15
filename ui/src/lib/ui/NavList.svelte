<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  id?: string | undefined;
  label: string;
  children: Snippet;
}

let { id = undefined, label, children }: Props = $props();
</script>

<nav {id} aria-label={label}>
  {@render children()}
</nav>

<style>
  nav {
    max-height: min(60vh, 420px);
    overflow-y: auto;
  }
</style>
