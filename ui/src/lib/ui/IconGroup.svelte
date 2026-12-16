<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label?: string | undefined;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<span
  class="icon-group"
  role="img"
  aria-label={label}
  aria-hidden={label === undefined ? "true" : undefined}
  title={label}
>
  {@render children()}
</span>

<style>
  .icon-group {
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
  }
</style>
