<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  id?: string | undefined;
  label: string;
  fill?: boolean;
  children: Snippet;
}

let { id = undefined, label, fill = false, fid = undefined, children }: Props = $props();
</script>

<nav {id} class:fill aria-label={label} data-fid={fid}>
  <div class="rows">
    {@render children()}
  </div>
</nav>

<style>
  nav {
    max-height: min(60vh, 420px);
    overflow-y: auto;
  }

  .fill > .rows {
    padding-bottom: var(--space-5);
  }

  .fill {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    padding: 0 var(--space-8);
    scrollbar-width: thin;
  }
</style>
