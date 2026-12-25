<script lang="ts">
import { useLocale } from "../i18n/context";
import { Text } from "../lib/ui";
import type { ToolMeasures } from "../model/eventFrame";

interface Props {
  measures: ToolMeasures;
  terse?: boolean;
}

let { measures, terse = false }: Props = $props();

const { language, t } = useLocale();
const numbers = $derived(new Intl.NumberFormat(language));
const results = $derived.by(() => {
  if (measures.results === undefined) {
    return "";
  }
  const count = numbers.format(measures.results);
  return t(measures.results === 1 ? "tool.results.one" : "tool.results.many", { count });
});
</script>

{#if measures.results !== undefined}
  {#if terse}<Text size="xs" tone="di" numeric title={results}>{numbers.format(measures.results)}</Text>{:else}{results}{/if}
{/if}
{#if measures.lines !== undefined}{t("tool.lines", { count: numbers.format(measures.lines) })}{/if}
{#if measures.added}<Text size="xs" tone="sage" numeric>+{measures.added}</Text>{/if}
{#if measures.removed}<Text size="xs" tone="ci-failed" numeric>−{measures.removed}</Text>{/if}
