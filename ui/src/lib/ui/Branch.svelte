<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  child?: boolean;
  last?: boolean;
  tree?: "sidebar" | "lineage";
  children: Snippet;
}

let { child = false, last = false, tree = "sidebar", children }: Props = $props();
</script>

<div class="branch" class:child class:last class:lineage={tree === "lineage"}>
  {@render children()}
</div>

<style>
  .branch {
    position: relative;
  }

  .branch.child::before {
    content: "";
    position: absolute;
    left: -13px;
    top: 0;
    bottom: 0;
    border-left: 1.5px solid var(--line3);
  }

  .branch.child.last::before {
    bottom: auto;
    height: 14px;
  }

  .branch.child::after {
    content: "";
    position: absolute;
    left: -13px;
    top: 13px;
    width: 9px;
    border-top: 1.5px solid var(--line3);
  }

  .branch.child.lineage::before {
    left: -10px;
    height: 20px;
  }

  .branch.child.lineage::after {
    left: -10px;
    top: 20px;
    width: 14px;
  }
</style>
