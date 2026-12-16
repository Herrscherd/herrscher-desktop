<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Column, EmptyState, MessageSquare, Pane, ScrollArea, Text } from "../lib/ui";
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
}

let { workspace, parent, focus }: Props = $props();
const { t } = useLocale();

const parentSession = $derived(workspace.sessions.find((session) => session.name === parent) ?? null);
const focusSession = $derived(
  focus === "" ? null : (workspace.sessions.find((session) => session.name === focus) ?? null),
);
const entries = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const salonAgents = $derived(parentSession === null ? [] : [parentSession, ...entries]);
const blocks = $derived(groupTranscript(workspace.transcript.entries));
const focusInfo = $derived(focusSession === null ? null : workspace.infoOf(focusSession.name));

const salon = untrack(() => new Salon());
$effect(() => {
  if (focusSession === null) {
    salon.sync(salonAgents.map((agent) => agent.name));
  }
});
onDestroy(() => salon.close());
</script>

{#if focusSession !== null}
  <Pane label={t("subagents.label")} fid="sous-agents-top">
    {#snippet header()}
      <Text size="md" tone="tx" truncate>{titleOf(focusSession)}</Text>
    {/snippet}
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
