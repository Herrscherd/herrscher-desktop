<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
  aside?: Snippet | undefined;
  lead?: Snippet | undefined;
  inset?: boolean;
  full?: boolean;
}

let { children, aside, lead, inset = false, full = false }: Props = $props();
</script>

<h3 class="label" class:full class:led={lead !== undefined} data-inset={inset}>
  {#if lead !== undefined}
    <span class="lead">{@render lead()}</span>
  {/if}
  <span class="title">{@render children()}</span>
  {#if aside !== undefined}
    <span class="aside">{@render aside()}</span>
  {/if}
</h3>

<style>
  .label {
    margin: 0;
    font-size: 11px;
    font-weight: 500;
    color: var(--di);
  }

  .label[data-inset="true"] {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px 3px;
    line-height: 1.45;
  }

  .label.led {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 8px 14px 3px;
    line-height: 1.45;
  }

  .lead {
    display: inline-flex;
    flex: none;
  }

  .title {
    min-width: 0;
  }

  .aside {
    font-weight: 400;
  }

  .label[data-inset="true"] .title {
    flex: 1 1 auto;
  }

  .label.full {
    display: block;
    width: 100%;
    line-height: 15.95px;
  }

  .label.full .title {
    display: block;
  }
</style>
