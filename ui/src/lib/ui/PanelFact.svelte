<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<div class="fact">
  <span class="label">{label}</span>
  <span class="value">{@render children()}</span>
</div>

<style>
  .fact {
    min-height: 24px;
    display: flex;
    align-items: center;
    font-size: var(--fs-12);
  }

  .label {
    width: 78px;
    flex: none;
    color: var(--di);
  }

  .value {
    flex: 1 1 auto;
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--mu);
  }
</style>
