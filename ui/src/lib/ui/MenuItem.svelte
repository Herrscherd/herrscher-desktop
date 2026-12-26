<script lang="ts">
import type { Snippet } from "svelte";
import type { HTMLLiAttributes } from "svelte/elements";

interface Props extends HTMLLiAttributes {
  leading: Snippet;
  trailing?: Snippet;
  current?: boolean;
  density?: "default" | "picker";
  children: Snippet;
}

let { leading, trailing, current = false, density = "default", children, ...rest }: Props = $props();
</script>

<li class="row" class:current class:picker={density === "picker"} {...rest}>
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

  .row.picker {
    min-height: var(--space-44);
    padding: var(--space-6) var(--space-8);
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

  .row.picker .logo {
    background: var(--logo-well);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
</style>
