<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, CirclePause, LoaderCircle } from "../lib/ui";
import type { ThreadState } from "../model/threads";
import { shortThreadWords } from "./status";

let { state }: { state: ThreadState } = $props();
const { t } = useLocale();
</script>

{#if state === "working"}
  <Chip tone="info" size="xs" icon={LoaderCircle} iconSize={10} spin>{t(shortThreadWords.working)}</Chip>
{:else if state === "awaiting"}
  <Chip tone="warn" size="xs" icon={CirclePause} iconSize={10}>{t(shortThreadWords.awaiting)}</Chip>
{:else}
  <Chip size="xs">{t(shortThreadWords[state])}</Chip>
{/if}
