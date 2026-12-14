<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  frozen: boolean;
  children: Snippet;
}

let { frozen, children }: Props = $props();
</script>

<div class="frozen" inert={frozen}>
  {@render children()}
</div>

<style>
  .frozen {
    display: contents;
  }
</style>
