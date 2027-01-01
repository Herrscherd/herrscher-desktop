<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  tone: "field" | "card" | "path" | "request";
  children: Snippet;
}

let { tone, fid = undefined, children }: Props = $props();
</script>

<div class="inset" data-tone={tone} data-fid={fid}>{@render children()}</div>

<style>
  .inset {
    display: flex;
    min-width: 0;
    padding: var(--space-8) var(--space-10);
    border-radius: 8px;
  }

  .inset[data-tone="field"] {
    align-items: center;
    gap: var(--space-8);
    background: var(--field-fill);
    box-shadow: inset 0 0 0 1px var(--input);
  }

  .inset[data-tone="card"] {
    align-items: flex-start;
    gap: var(--space-10);
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .inset[data-tone="path"] {
    align-items: center;
    gap: var(--space-8);
    background: var(--search);
    font-size: var(--fs-12);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .inset[data-tone="request"] {
    align-items: center;
    gap: var(--space-8);
    background: var(--request-tile);
    box-shadow: inset 0 0 0 1px var(--request-tile-edge);
  }
</style>
