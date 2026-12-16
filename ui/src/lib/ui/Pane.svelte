<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import { fitHeader } from "./headerFit";

interface Props extends Fidable {
  label: string;
  header?: Snippet;
  children: Snippet;
  fluidHeader?: boolean;
}

let { label, header, children, fluidHeader = false, fid = undefined }: Props = $props();
</script>

<main class="pane" aria-label={label}>
  {#if header}
    <header class="top" class:fluid={fluidHeader} data-fid={fid} use:fitHeader>{@render header()}</header>
  {/if}
  {@render children()}
</main>

<style>
  .pane {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .top {
    height: 44px;
    padding: 0 var(--space-8) 0 var(--space-16);
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
    min-width: 0;
  }

  .top.fluid {
    height: auto;
    min-height: 44px;
    padding: var(--space-8) var(--space-8) var(--space-8) var(--space-16);
    border-bottom: 0;
    box-shadow: inset 0 -1px 0 var(--line);
    flex-wrap: wrap;
  }

  :global(header.top [data-collapsed]) {
    display: none;
  }
</style>
