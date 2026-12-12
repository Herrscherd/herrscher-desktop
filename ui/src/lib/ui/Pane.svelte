<script lang="ts">
import type { Snippet } from "svelte";
import { fitHeader } from "./headerFit";

interface Props {
  label: string;
  header: Snippet;
  children: Snippet;
}

let { label, header, children }: Props = $props();
</script>

<main class="pane" aria-label={label}>
  <header class="top" use:fitHeader>{@render header()}</header>
  {@render children()}
</main>

<style>
  .pane {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .top {
    height: 44px;
    padding: 0 8px 0 16px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 8px;
    flex: none;
    min-width: 0;
  }

  :global(header.top [data-collapsed]) {
    display: none;
  }
</style>
