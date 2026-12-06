<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  href: string;
  children: Snippet;
}

let { href, children }: Props = $props();
</script>

<a class="link" {href} target="_blank" rel="noreferrer">{@render children()}</a>

<style>
  .link {
    flex: none;
    color: var(--info);
    font-size: 12px;
    text-decoration: none;
  }

  .link:hover {
    text-decoration: underline;
  }

  .link:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
    border-radius: 2px;
  }
</style>
