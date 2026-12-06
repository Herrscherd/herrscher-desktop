<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  text: string;
  actions?: Snippet;
}

let { label, text, actions }: Props = $props();
</script>

<div class="queued">
  <span class="label">{label}</span>
  <span class="text">{text}</span>
  {#if actions}
    {@render actions()}
  {/if}
</div>

<style>
  .queued {
    height: 36px;
    padding: 0 6px 0 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    border-radius: 10px;
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .label {
    flex: none;
    font-size: 11px;
    color: var(--mu);
    white-space: nowrap;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 12.5px;
    color: var(--queued);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
