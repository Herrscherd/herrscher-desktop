<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, CirclePause, CollapsibleLabel, LoaderCircle } from "../lib/ui";
import type { ThreadState } from "../model/threads";
import { shortThreadWords, threadWords } from "./status";

let { state, size = "xs" }: { state: ThreadState; size?: "xs" | "md" } = $props();
const { t } = useLocale();
const words = $derived(size === "xs" ? shortThreadWords : threadWords);
const iconSize = $derived(size === "xs" ? 10 : 11);
const spoken = $derived(size === "xs" ? undefined : t(words[state]));
</script>

{#snippet word()}
  {#if spoken === undefined}{t(words[state])}{:else}<CollapsibleLabel text={spoken} collapseAt={3} />{/if}
{/snippet}

{#if state === "working"}
  <Chip tone="info" {size} icon={LoaderCircle} {iconSize} spin title={spoken} {spoken}>{@render word()}</Chip>
{:else if state === "awaiting"}
  <Chip tone="warn" {size} icon={CirclePause} {iconSize} title={spoken} {spoken}>{@render word()}</Chip>
{:else}
  <Chip {size}>{t(words[state])}</Chip>
{/if}
