<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  stale: boolean;
  depth: "list" | "panel";
  blocked?: string | undefined;
  children: Snippet;
}

let { stale, depth, blocked = undefined, children }: Props = $props();
</script>

{#if depth === "list"}
  <div class="zone" class:stale data-depth={depth}>{@render children()}</div>
{:else}
  <fieldset class="zone" class:stale data-depth={depth} disabled={stale} title={stale ? blocked : undefined}>{@render children()}</fieldset>
{/if}

<style>
  .zone {
    display: contents;
  }

  .zone.stale {
    display: block;
    min-inline-size: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .zone.stale[data-depth="list"] {
    opacity: 0.55;
  }

  .zone.stale[data-depth="panel"] {
    opacity: 0.6;
    --disabled-opacity: 1;
  }
</style>
