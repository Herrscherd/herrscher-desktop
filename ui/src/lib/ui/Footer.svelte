<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
  height?: number;
  paddingX?: number;
}

let { children, height = 48, paddingX = 8 }: Props = $props();
</script>

<div class="footer" style:height={`${height}px`} style:padding={`0 ${paddingX}px`}>{@render children()}</div>

<style>
  .footer {
    border-top: 1px solid var(--line);
    background: var(--sb);
    display: flex;
    align-items: center;
    flex: none;
    min-width: 0;
  }
</style>
