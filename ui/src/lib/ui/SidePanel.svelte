<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  header: Snippet;
  children: Snippet;
}

let { label, header, children }: Props = $props();
</script>

<aside class="side" aria-label={label}>
  <div class="head">{@render header()}</div>
  <div class="body">{@render children()}</div>
</aside>

<style>
  .side {
    flex: 0 0 344px;
    min-width: 0;
    border-left: 1px solid var(--line);
    background: var(--side);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .head {
    height: 44px;
    padding: 0 10px 0 14px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 8px;
    flex: none;
  }

  .body {
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 12px 14px;
  }
</style>
