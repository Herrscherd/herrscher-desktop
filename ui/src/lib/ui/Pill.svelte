<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  title: string;
  children: Snippet;
}

let { title, children }: Props = $props();
</script>

<span class="pill" {title}>{@render children()}</span>

<style>
  .pill {
    height: 24px;
    padding: 0 8px;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    flex: none;
    background: rgba(255, 255, 255, 0.04);
    white-space: nowrap;
  }
</style>
