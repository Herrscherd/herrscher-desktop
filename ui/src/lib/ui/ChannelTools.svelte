<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<ul class="tools" aria-label={label}>
  {@render children()}
</ul>

<style>
  .tools {
    display: flex;
    flex-direction: column;
    margin: var(--space-2) 0 var(--space-2) var(--space-44);
    padding: var(--space-6) var(--space-10);
    border-radius: 8px;
    background: var(--tools);
    box-shadow: inset 0 0 0 1px var(--line);
    list-style: none;
  }
</style>
