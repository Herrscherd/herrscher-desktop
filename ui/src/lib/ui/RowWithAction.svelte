<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  revealed?: boolean;
  main: Snippet;
  action: Snippet;
}

let { revealed = false, main, action }: Props = $props();
</script>

<div class="row" class:revealed>
  <div class="main">{@render main()}</div>
  <div class="action">{@render action()}</div>
</div>

<style>
  .row {
    display: flex;
    align-items: flex-start;
  }

  .main {
    flex: 1 1 auto;
    min-width: 0;
    margin-left: var(--space-6);
  }

  .action {
    flex: none;
    margin: var(--space-6) var(--space-6) 0 var(--space-2);
    opacity: 0;
    transition: opacity var(--motion) ease-out;
  }

  .row.revealed .action,
  .row:hover .action,
  .row:focus-within .action {
    opacity: 1;
  }
</style>
