<script lang="ts">
import { invoke } from "@tauri-apps/api/core";
import type { Snippet } from "svelte";

interface Props {
  href: string;
  children: Snippet;
}

let { href, children }: Props = $props();

function open(event: MouseEvent) {
  event.preventDefault();
  void invoke("open_external", { url: href });
}
</script>

<a class="link" {href} onclick={open} rel="noreferrer">{@render children()}</a>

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
