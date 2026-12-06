<script lang="ts">
import { invoke } from "@tauri-apps/api/core";
import type { Snippet } from "svelte";
import { useLocale } from "../../i18n/context";

interface Props {
  href: string;
  label: string;
  children: Snippet;
}

let { href, label, children }: Props = $props();

const { t } = useLocale();
let failedHref = $state<string | null>(null);
const failed = $derived(failedHref === href);

async function open(event: MouseEvent) {
  event.preventDefault();
  const target = href;
  failedHref = null;
  try {
    await invoke("open_external", { url: target });
  } catch {
    failedHref = target;
  }
}
</script>

<a class="link" {href} aria-label={label} onclick={open}>{@render children()}</a>
{#if failed}
  <span class="failure" role="alert">{t("link.openFailed")}</span>
{/if}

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

  .failure {
    flex: none;
    color: var(--warn);
    font-size: 12px;
  }
</style>
