<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Column, EmptyState, MessageSquare, Pane, ScrollArea, Stack, Text } from "../lib/ui";
import { formatDollars } from "../model/format";
import type { SubagentsMode } from "../model/registry";
import { Salon } from "../model/salon.svelte";
import { titleOf } from "../model/sessions";
import { subagentThread } from "../model/subagents";
import { groupTranscript } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import AgentTurn from "./AgentTurn.svelte";
import SalonFeed from "./SalonFeed.svelte";
import UserTurn from "./UserTurn.svelte";

interface Props {
  workspace: Workspace;
  parent: string;
  focus: string;
  mode: SubagentsMode;
}

let { workspace, parent, focus, mode }: Props = $props();
const { language, t } = useLocale();

const parentSession = $derived(workspace.sessions.find((session) => session.name === parent) ?? null);
const entries = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const salonAgents = $derived(parentSession === null ? [] : [parentSession, ...entries]);
const focusSession = $derived(focus === "" ? null : (workspace.sessions.find((session) => session.name === focus) ?? null));
const focusEntry = $derived(entries.find((entry) => entry.name === focus) ?? null);
const focusInfo = $derived(focusSession === null ? null : workspace.infoOf(focusSession.name));
const threadShown = $derived(mode !== "salon" && focusSession !== null);
const followed = $derived(
  threadShown ? [focus] : salonAgents.map((agent) => agent.name),
);
const focusTranscript = $derived(threadShown ? (salon.transcripts[focus] ?? null) : null);
const blocks = $derived(focusTranscript === null ? [] : groupTranscript(focusTranscript.entries));

const salon = untrack(() => new Salon());
$effect(() => {
  salon.sync(followed);
});
onDestroy(() => salon.close());
</script>

{#if threadShown && focusSession !== null}
  <Pane label={t("subagents.label")} fid="sous-agents-top">
    {#snippet header()}
      <Text size="md" tone="tx" truncate>{titleOf(focusSession)}</Text>
    {/snippet}
    <Stack direction="row" grow fid="sous-agents-fil">
      <ScrollArea label={t("conversation.label")} stickToEnd>
        {#if blocks.length === 0}
          <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
        {:else}
          <Column>
            {#each blocks as block (block.key)}
              {#if block.kind === "user"}
                <UserTurn text={block.entry.text} />
              {:else}
                <AgentTurn
                  agent={focusSession.agent}
                  model={focusInfo?.model ?? ""}
                  effort={focusInfo?.effort ?? ""}
                  items={block.items}
                  live={null}
                  daemonNow={workspace.daemonNow}
                />
              {/if}
            {/each}
          </Column>
        {/if}
      </ScrollArea>
      {#if mode === "lignee" && focusEntry !== null}
        <Column>
          <Text size="xs" tone="di">{t("subagents.detail.title")}</Text>
          <Text size="sm" tone="tx">{t("subagents.detail.agent", { name: focusSession.agent })}</Text>
          <Text size="sm" tone="tx" numeric>{t("subagents.detail.turns", { count: focusEntry.turns })}</Text>
          <Text size="sm" tone="tx" numeric>{t("subagents.detail.calls", { count: focusEntry.toolCalls })}</Text>
          <Text size="sm" tone="tx" numeric>{t("subagents.detail.cost", { amount: formatDollars(language, focusEntry.cost) })}</Text>
        </Column>
      {/if}
    </Stack>
  </Pane>
{:else}
  <Pane label={t("subagents.label")} fid="sous-agents-top">
    {#snippet header()}
      {#if parentSession !== null}
        <Text size="md" tone="tx" truncate>{titleOf(parentSession)}</Text>
      {/if}
    {/snippet}
    {#if entries.length === 0}
      <EmptyState glyph={MessageSquare} title={t("subagents.empty")} />
    {:else}
      <SalonFeed {salon} {workspace} agents={salonAgents} />
    {/if}
  </Pane>
{/if}
