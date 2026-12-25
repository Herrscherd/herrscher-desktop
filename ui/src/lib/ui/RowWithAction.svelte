<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  revealed?: boolean;
  flush?: boolean;
  main: Snippet;
  action: Snippet;
}

let { revealed = false, flush = false, main, action }: Props = $props();
</script>

<div class="row" class:revealed class:flush>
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

  .row.flush {
    align-items: center;
  }

  .row.flush .main,
  .row.flush .action {
    margin: 0;
  }

  .row.revealed .action,
  .row:hover .action,
  .row:focus-within .action {
    opacity: 1;
  }
</style>
