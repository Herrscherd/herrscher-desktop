<script lang="ts">
import { useLocale } from "../i18n/context";
import { Dot } from "../lib/ui";
import type { ThreadState } from "../model/threads";
import { threadWords } from "./status";

interface Props {
  state: ThreadState;
}

let { state }: Props = $props();

const { t } = useLocale();
</script>

{#if state === "working"}
  <Dot tone="info" size={7} label={t(threadWords[state])} />
{:else if state === "awaiting"}
  <Dot tone="warn" size={7} label={t(threadWords[state])} />
{:else}
  {t(threadWords[state])}
{/if}
