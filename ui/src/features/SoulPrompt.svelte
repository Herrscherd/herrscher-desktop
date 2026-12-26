<script lang="ts">
import type { Snippet } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Notice, PromptBar, Stack, Text } from "../lib/ui";
import { type AgentStudio, parseWrittenSoul, soulWriteCall } from "../model/agentStudio";
import { failureDetail, failureLead } from "../model/failure";
import { pluginRead } from "../verbs/call";

interface Props {
  soul: string;
  studio: AgentStudio;
  label: string;
  placeholder: string;
  unavailable: string;
  tinted?: boolean;
  onsoul: (soul: string) => void;
  children?: Snippet | undefined;
  fid?: string;
}

let {
  soul,
  studio,
  label,
  placeholder,
  unavailable,
  tinted = false,
  onsoul,
  children = undefined,
  fid = "soul-prompt",
}: Props = $props();

const { language, t } = useLocale();
let bar: PromptBar | undefined = $state();
let asked = $state("");
let writing = $state(false);
let refusedUnannounced = $state(false);
let failure = $state<Failure | null>(null);

export function focus(): void {
  bar?.focus();
}

export async function submit(): Promise<void> {
  const request = asked.trim();
  refusedUnannounced = !studio.announced.has("soulWrite");
  failure = null;
  if (refusedUnannounced || writing) {
    return;
  }
  if (request === "") {
    focus();
    return;
  }
  writing = true;
  const written = await pluginRead(soulWriteCall(request, soul), language, parseWrittenSoul);
  writing = false;
  if (written.ok) {
    asked = "";
    onsoul(written.value);
  } else {
    failure = written.failure;
  }
}
</script>

{#if refusedUnannounced || writing || failure !== null}
  <Stack direction="column" paddingCss={tinted ? "var(--space-8) 0 0" : "var(--space-8) var(--space-14)"}>
    {#if failure !== null}
      <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    {:else}
      <Text size="sm" tone="mu" role="status">{writing ? t("agents.soul.writing") : unavailable}</Text>
    {/if}
  </Stack>
{/if}
<PromptBar bind:this={bar} bind:value={asked} {label} {placeholder} {tinted} disabled={writing} onsubmit={() => void submit()} {fid} {children} />
