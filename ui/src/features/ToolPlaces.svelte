<script lang="ts">
import { useLocale } from "../i18n/context";
import { Code } from "../lib/ui";

interface Props {
  paths: readonly string[];
}

let { paths }: Props = $props();

const { language, t } = useLocale();
const places = $derived(new Intl.ListFormat(language, { type: "conjunction" }).formatToParts(paths));
</script>

{#if places.length > 0}
  {t("tool.in")}
  {#each places as place, index (index)}{#if place.type === "element"}<Code>{place.value}</Code>{:else}{place.value}{/if}{/each}
{/if}
