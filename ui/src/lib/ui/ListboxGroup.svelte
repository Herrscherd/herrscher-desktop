<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<fieldset class="group" aria-label={label}>
  {@render children()}
</fieldset>

<style>
  .group {
    min-width: 0;
    margin: 0;
    border: 0;
    padding: 0;
  }
</style>
