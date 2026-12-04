<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  footer?: Snippet;
  children: Snippet;
}

let { footer, children }: Props = $props();
</script>

<div class="bubble">
  {@render children()}
  {#if footer}
    <div class="foot">{@render footer()}</div>
  {/if}
</div>

<style>
  .bubble {
    align-self: flex-end;
    max-width: 82%;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--card);
    border: 1px solid var(--line2);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .foot {
    display: flex;
    align-items: center;
    gap: 6px;
  }
</style>
