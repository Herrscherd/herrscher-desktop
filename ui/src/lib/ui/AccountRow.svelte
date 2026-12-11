<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  leading: Snippet;
  children: Snippet;
  trailing?: Snippet;
}

let { leading, children, trailing }: Props = $props();
</script>

<div class="acct">
  <span class="leading">{@render leading()}</span>
  <div class="body"><span class="text">{@render children()}</span></div>
  {#if trailing}
    <span class="trailing">{@render trailing()}</span>
  {/if}
</div>

<style>
  .acct {
    height: 36px;
    padding: 0 6px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .acct:hover {
    background: var(--hover);
  }

  .leading,
  .trailing {
    display: inline-flex;
    align-items: center;
    flex: none;
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: baseline;
    gap: 6px;
  }

  .text {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
</style>
