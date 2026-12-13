<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  tone?: "neutral" | "warn" | "err";
  grow?: boolean;
  dense?: boolean;
  label?: string;
  header?: Snippet;
  children: Snippet;
}

let { tone = "neutral", grow = false, dense = false, label, header, children }: Props = $props();
const group = $derived(label === undefined ? {} : { role: "group", "aria-label": label });
</script>

<div class="card" class:grow class:dense data-variant={tone} {...group}>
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

  .card.grow {
    flex: 1 1 0;
  }

  .card[data-variant="warn"] {
    border-color: var(--warn-edge);
  }

  .card[data-variant="err"] {
    border-color: var(--err-edge);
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

  .card.dense .body {
    padding: 10px 12px;
    gap: 4px;
  }
</style>
