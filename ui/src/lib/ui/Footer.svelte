<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div class="footer">{@render children()}</div>

<style>
  .footer {
    height: 52px;
    padding: 0 16px;
    border-top: 1px solid var(--line);
    background: var(--sb);
    display: flex;
    align-items: center;
    flex: none;
    min-width: 0;
  }
</style>
