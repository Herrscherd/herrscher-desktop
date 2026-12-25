<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
  aside?: Snippet | undefined;
  lead?: Snippet | undefined;
  inset?: boolean;
  full?: boolean;
  fid?: string | undefined;
}

let { children, aside, lead, inset = false, full = false, fid = undefined }: Props = $props();
</script>

<h3 class="label" class:full class:led={lead !== undefined} data-inset={inset} data-fid={fid}>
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
    font-size: var(--fs-11);
    font-weight: 500;
    color: var(--di);
  }

  .label[data-inset="true"] {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    padding: var(--space-6) var(--space-8) var(--space-3);
    line-height: 1.45;
  }

  .label.led {
    display: flex;
    align-items: center;
    gap: var(--space-5);
    padding: var(--space-8) var(--space-14) var(--space-3);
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
    line-height: var(--lh-15-95);
  }

  .label.full.led {
    display: flex;
    padding: 0;
  }

  .label.full .title {
    display: block;
  }
</style>
