<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  child?: boolean;
  last?: boolean;
  children: Snippet;
}

let { child = false, last = false, children }: Props = $props();
</script>

<div class="branch" class:child class:last>
  {@render children()}
</div>

<style>
  .branch {
    position: relative;
  }

  .branch.child::before {
    content: "";
    position: absolute;
    left: -10px;
    top: 0;
    bottom: 0;
    border-left: 1.5px solid var(--line3);
  }

  .branch.child.last::before {
    bottom: auto;
    height: 20px;
  }

  .branch.child::after {
    content: "";
    position: absolute;
    left: -10px;
    top: 20px;
    width: 14px;
    border-top: 1.5px solid var(--line3);
  }
</style>
