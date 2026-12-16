<script lang="ts">
import type { Snippet } from "svelte";
import type { HTMLLiAttributes } from "svelte/elements";

interface Props extends HTMLLiAttributes {
  leading: Snippet;
  trailing?: Snippet;
  current?: boolean;
  children: Snippet;
}

let { leading, trailing, current = false, children, ...rest }: Props = $props();
</script>

<li class="row" class:current {...rest}>
  <span class="logo">{@render leading()}</span>
  <div class="body">{@render children()}</div>
  {#if trailing}
    {@render trailing()}
  {/if}
</li>

<style>
  .row {
    min-height: 30px;
    padding: 0 var(--space-8);
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .row:hover {
    background: var(--hover);
  }

  .row.current {
    background: var(--active);
  }

  .logo {
    width: 28px;
    height: 28px;
    border-radius: var(--r-sm);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
</style>
