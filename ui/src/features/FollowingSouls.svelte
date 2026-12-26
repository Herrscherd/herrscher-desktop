<script lang="ts">
import { useLocale } from "../i18n/context";
import { namedParts } from "../i18n/namedParts";
import { Button, Dialog, FileText, Icon, Kbd, SourceLines, Stack, Text } from "../lib/ui";
import { soulLines } from "../model/agentSoul";
import { type AgentStudio, parseSharedSouls, type SharedSoul, sharedSoulsCall } from "../model/agentStudio";
import { daemonResource } from "../model/daemonResource.svelte";
import { pluginRead } from "../verbs/call";
import MarkdownBlocks from "./MarkdownBlocks.svelte";
import NamedSentence from "./NamedSentence.svelte";

interface Props {
  studio: AgentStudio;
  online: boolean;
}

let { studio, online }: Props = $props();

const glimpse = 3;
const { language, t } = useLocale();
let read = $state<SharedSoul | null>(null);

const souls = daemonResource(() => pluginRead(sharedSoulsCall, language, parseSharedSouls), {
  online: () => online && studio.announced.has("sharedSouls"),
});
</script>

{#each souls.value ?? [] as soul (soul.name)}
  <Stack direction="row" align="center" gap={2} height="var(--size-34)" framed paddingCss="0 var(--space-10)" marginCss="var(--space-12) var(--space-14) var(--space-6) calc(var(--size-43) + var(--space-14))" fid="agent-shared-soul">
    <Icon glyph={FileText} size={13} tone="di" />
    <Stack grow>
      <Text size="sm" tone="di" truncate>
        <NamedSentence parts={namedParts([`@${soul.name}`], language, (name) => t("agents.soul.follows", { name }))}>
          {#snippet named(file)}<Text mono size="caption" tone="mu" lineHeight="inherit">{file}</Text>{/snippet}
        </NamedSentence>
      </Text>
    </Stack>
    <Button variant="ghost" size="sm" loose onclick={() => { read = soul; }}>{t("agents.soul.show")}</Button>
  </Stack>
  {#if soul.soul !== ""}
    <SourceLines lines={soulLines(soul.soul).slice(0, glimpse)} quiet />
  {/if}
{/each}
{#if read !== null}
  <Dialog compact title={read.name} closeLabel={t("agents.create.close")} onclose={() => { read = null; }}>
    {#snippet hints()}
      <Kbd>{t("keys.escape")}</Kbd>
    {/snippet}
    {#if read.soul === ""}
      <Text size="sm" tone="mu">{t("agents.soul.sharedUnread")}</Text>
    {:else}
      <MarkdownBlocks source={read.soul} />
    {/if}
  </Dialog>
{/if}
