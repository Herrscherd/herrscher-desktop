<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  footer?: Snippet | undefined;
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
    padding: var(--space-9) var(--space-12);
    border-radius: 12px 12px 4px 12px;
    background: var(--bubble);
    border: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }

  .foot {
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }
</style>
