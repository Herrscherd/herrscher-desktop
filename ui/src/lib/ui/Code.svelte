<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<code class="code">{@render children()}</code>

<style>
  .code {
    font-family: var(--mono);
    font-size: 11.5px;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--code);
    color: var(--tx);
  }
</style>
