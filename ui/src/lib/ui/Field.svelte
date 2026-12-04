<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  term: string;
  children: Snippet;
}

let { term, children }: Props = $props();
</script>

<div class="field">
  <dt class="term">{term}</dt>
  <dd class="value">{@render children()}</dd>
</div>

<style>
  .field {
    display: grid;
    grid-template-columns: 112px 1fr;
    align-items: center;
    gap: 8px;
    min-height: 26px;
  }

  .term {
    font-size: 12.5px;
    color: var(--di);
  }

  .value {
    margin: 0;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: var(--tx);
  }
</style>
