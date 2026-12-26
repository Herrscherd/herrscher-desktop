<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  id: string;
  labelledBy: string;
  grow?: boolean;
  docked?: boolean;
  children: Snippet;
}

let { id, labelledBy, grow = false, docked = false, children }: Props = $props();
</script>

<div {id} class="panel" class:grow class:docked role="tabpanel" aria-labelledby={labelledBy}>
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

  .docked {
    flex: 0 1 var(--size-450);
  }
</style>
