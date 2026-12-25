<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  overlay?: boolean;
  main: Snippet;
  action: Snippet;
}

let { overlay = false, main, action }: Props = $props();
</script>

<div class="row" class:overlay>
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

  .row.overlay {
    position: relative;
  }

  .row.overlay .main {
    margin-left: 0;
  }

  .row.overlay .action {
    position: absolute;
    top: var(--space-4);
    right: var(--space-10);
    margin: 0;
    border-radius: 6px;
    background: var(--pop);
    box-shadow: 0 0 0 1px var(--line2);
  }

  .row:hover .action,
  .row:focus-within .action {
    opacity: 1;
  }
</style>
