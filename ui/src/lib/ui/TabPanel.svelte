<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  id: string;
  labelledBy: string;
  grow?: boolean;
  children: Snippet;
}

let { id, labelledBy, grow = false, children }: Props = $props();
</script>

<div {id} class="panel" class:grow role="tabpanel" aria-labelledby={labelledBy}>
  {@render children()}
</div>

<style>
  .panel {
    min-width: 0;
  }

  .grow {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
  }
</style>
