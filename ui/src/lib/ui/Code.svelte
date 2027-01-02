<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  size?: "md" | "sm";
  tone?: "err-soft" | undefined;
  truncate?: boolean;
  title?: string | undefined;
  children: Snippet;
}

let { size = "md", tone = undefined, truncate = false, title = undefined, children }: Props = $props();
</script>

<code class="code" class:truncate data-size={size} data-tone={tone} {title}>{@render children()}</code>

<style>
  .code {
    font-family: var(--mono);
    font-size: var(--fs-11-5);
    padding: var(--space-1) var(--space-5);
    border-radius: 4px;
    background: var(--code);
    color: var(--tx);
  }

  .code[data-tone="err-soft"] {
    color: var(--err-soft);
  }

  .code.truncate {
    line-height: normal;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .code[data-size="sm"] {
    font-size: var(--fs-10-5);
  }
</style>
