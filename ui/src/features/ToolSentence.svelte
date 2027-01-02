<script lang="ts">
import { useLocale } from "../i18n/context";
import { Code, Text } from "../lib/ui";
import type { ToolEntry } from "../model/transcript";
import ToolPlaces from "./ToolPlaces.svelte";
import { toolSubjectTone, toolVerb } from "./toolLook";

interface Props {
  tool: ToolEntry;
  running: boolean;
}

let { tool, running }: Props = $props();

const { t } = useLocale();
const subjectTone = $derived(toolSubjectTone(tool.tool));
const failureSummary = $derived(
  tool.state === "failed" && subjectTone === null ? (tool.summary ?? "") : "",
);
</script>

{#if failureSummary !== ""}
  <Text size="md" tone="err-soft" title={tool.detail === "" ? undefined : tool.detail}>{failureSummary}</Text>
{:else}
  {t(toolVerb(tool.tool, running))}
  {#if tool.detail !== ""}
    {#if subjectTone === null}
      <Code>{tool.detail}</Code>
    {:else}
      <Text size="md" tone={subjectTone}>{tool.detail}</Text>
    {/if}
  {/if}
  <ToolPlaces paths={tool.paths ?? []} />
  {tool.summary ?? ""}
{/if}
