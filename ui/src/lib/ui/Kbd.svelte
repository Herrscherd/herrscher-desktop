<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  children: Snippet;
  decorative?: boolean;
  joined?: boolean;
}

let { fid = undefined, children, decorative = false, joined = false }: Props = $props();
</script>

<kbd class="kbd" class:joined data-fid={fid} aria-hidden={decorative ? "true" : undefined}>{@render children()}</kbd>

<style>
  .joined {
    margin-left: var(--space-2);
  }

  .kbd {
    height: 17px;
    min-width: 17px;
    padding: 0 var(--space-4);
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    background: var(--kbd);
    box-shadow: inset 0 -1px 0 var(--kbd-edge);
    font: 500 var(--fs-10) var(--mono-key);
    color: var(--kbd-ink, var(--mu));
  }
</style>
