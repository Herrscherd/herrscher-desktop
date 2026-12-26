<script lang="ts">
import { useLocale } from "../i18n/context";
import { Code, Text } from "../lib/ui";
import type { ToolEntry } from "../model/transcript";
import { toolSubjectTone, toolVerb } from "./toolLook";

interface Props {
  tool: ToolEntry;
  running: boolean;
}

let { tool, running }: Props = $props();

const { language, t } = useLocale();
const subjectTone = $derived(toolSubjectTone(tool.tool));
const places = $derived(
  new Intl.ListFormat(language, { type: "conjunction" }).formatToParts(tool.paths ?? []),
);
</script>

{t(toolVerb(tool.tool, running))}
{#if tool.detail !== ""}
  {#if subjectTone === null}
    <Code>{tool.detail}</Code>
  {:else}
    <Text size="md" tone={subjectTone}>{tool.detail}</Text>
  {/if}
{/if}
{#if places.length > 0}
  {t("tool.in")}
  {#each places as place, index (index)}{#if place.type === "element"}<Code>{place.value}</Code>{:else}{place.value}{/if}{/each}
{/if}
{tool.summary ?? ""}
