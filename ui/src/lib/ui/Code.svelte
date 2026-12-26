<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  size?: "md" | "sm";
  children: Snippet;
}

let { size = "md", children }: Props = $props();
</script>

<code class="code" data-size={size}>{@render children()}</code>

<style>
  .code {
    font-family: var(--mono);
    font-size: var(--fs-11-5);
    padding: var(--space-1) var(--space-5);
    border-radius: 4px;
    background: var(--code);
    color: var(--tx);
  }

  .code[data-size="sm"] {
    font-size: var(--fs-10-5);
  }
</style>
