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
    max-width: 78%;
    padding: 9px 12px;
    border-radius: 12px 12px 4px 12px;
    background: var(--bubble);
    border: 1px solid var(--line);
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
