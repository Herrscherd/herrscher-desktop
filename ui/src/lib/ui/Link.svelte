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
let latestAttempt = 0;
const failed = $derived(failedHref === href);

async function open(event: MouseEvent) {
  event.preventDefault();
  const target = href;
  latestAttempt += 1;
  const attempt = latestAttempt;
  failedHref = null;
  try {
    await invoke("open_external", { url: target });
  } catch {
    if (attempt === latestAttempt) {
      failedHref = target;
    }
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
    font-size: var(--fs-12);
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
    font-size: var(--fs-12);
  }
</style>
