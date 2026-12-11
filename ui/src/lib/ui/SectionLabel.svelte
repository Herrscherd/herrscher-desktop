<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<h3 class="label">{@render children()}</h3>

<style>
  .label {
    margin: 0;
    font-size: 11px;
    font-weight: 500;
    color: var(--di);
  }
</style>
