<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  title?: string | undefined;
  children: Snippet;
}

let { title, children }: Props = $props();
const titleId = $props.id();
</script>

{#if title !== undefined}
  <div class="title" id={titleId}>{title}</div>
{/if}
<section class="rows" aria-labelledby={title === undefined ? undefined : titleId}>{@render children()}</section>

<style>
  .title {
    padding: var(--space-12) var(--space-14) var(--space-3);
    display: flex;
    align-items: center;
    flex: none;
    font-size: var(--fs-11);
    font-weight: 500;
    color: var(--di);
  }

  .rows {
    padding: 0 var(--space-6);
    flex: none;
  }
</style>
