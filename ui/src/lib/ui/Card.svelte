<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  tone?: "neutral" | "warn" | "err";
  header?: Snippet;
  children: Snippet;
}

let { tone = "neutral", header, children }: Props = $props();
</script>

<div class="card" data-variant={tone}>
  {#if header}
    <div class="head">{@render header()}</div>
  {/if}
  <div class="body">{@render children()}</div>
</div>

<style>
  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 10px;
    min-width: 0;
  }

  .card[data-variant="warn"] {
    border-color: rgba(251, 191, 36, 0.3);
  }

  .card[data-variant="err"] {
    border-color: rgba(248, 113, 113, 0.3);
  }

  .head {
    height: 38px;
    padding: 0 10px 0 14px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fg);
  }

  .body {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
</style>
