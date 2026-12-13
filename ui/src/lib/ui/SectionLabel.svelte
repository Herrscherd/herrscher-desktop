<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
  aside?: Snippet | undefined;
  inset?: boolean;
}

let { children, aside, inset = false }: Props = $props();
</script>

<h3 class="label" data-inset={inset}>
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

  .title {
    min-width: 0;
  }

  .aside {
    font-weight: 400;
  }

  .label[data-inset="true"] .title {
    flex: 1 1 auto;
  }
</style>
