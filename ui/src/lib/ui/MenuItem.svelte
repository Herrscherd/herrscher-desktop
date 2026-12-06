<script lang="ts">
import type { Snippet } from "svelte";
import type { HTMLLiAttributes } from "svelte/elements";

interface Props extends HTMLLiAttributes {
  leading: Snippet;
  trailing?: Snippet;
  children: Snippet;
}

let { leading, trailing, children, ...rest }: Props = $props();
</script>

<li class="row" {...rest}>
  <span class="logo">{@render leading()}</span>
  <div class="body">{@render children()}</div>
  {#if trailing}
    {@render trailing()}
  {/if}
</li>

<style>
  .row {
    padding: 8px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .row:hover {
    background: var(--hover);
  }

  .logo {
    width: 28px;
    height: 28px;
    border-radius: 7px;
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
