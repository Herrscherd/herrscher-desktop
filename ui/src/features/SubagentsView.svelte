<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Column, Crumb, EmptyState, MessageSquare, Pane, ScrollArea, Stack, Text } from "../lib/ui";
import { formatDollars } from "../model/format";
import { projectMarkOf, projectMonogram } from "../model/projects";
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
const contextLabel = $derived(
  focusInfo === null || focusInfo.contextWindow <= 0
    ? ""
    : `${focusInfo.contextTokens.toLocaleString(language)} / ${focusInfo.contextWindow.toLocaleString(language)}`,
);
const threadShown = $derived(mode !== "salon" && focusSession !== null);
const followed = $derived(
  threadShown ? [focus] : salonAgents.map((agent) => agent.name),
);
const salon = untrack(() => new Salon());
const focusTranscript = $derived(threadShown ? (salon.transcripts[focus] ?? null) : null);
const blocks = $derived(focusTranscript === null ? [] : groupTranscript(focusTranscript.entries));

$effect(() => {
  salon.sync(followed);
});
onDestroy(() => salon.close());
</script>

{#if threadShown && focusSession !== null}
  <Pane label={t("subagents.label")} fid="sous-agents-top">
    {#snippet header()}
      {#if focusInfo !== null && focusInfo.project !== ""}
        <Crumb initials={projectMonogram(projectMarkOf(focusInfo.project, workspace.projects))} project={focusInfo.project} title={titleOf(focusSession)} />
      {:else}
        <Text size="md" tone="tx" truncate>{titleOf(focusSession)}</Text>
      {/if}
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
                  account={focusSession.account}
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
        <Stack direction="column" fid="sous-agents-lignee">
          <Text size="xs" tone="di">{t("subagents.detail.title")}</Text>
          <Stack direction="row" gap={2}>
            <Text size="xs" tone="di">{t("subagents.detail.model")}</Text>
            <Text size="xs" tone="tx" truncate>{focusInfo?.model ?? ""}</Text>
          </Stack>
          <Stack direction="row" gap={2}>
            <Text size="xs" tone="di">{t("subagents.detail.context")}</Text>
            <Text size="xs" tone="tx" numeric>{contextLabel}</Text>
          </Stack>
          {#if focusEntry.cost !== null}
            <Stack direction="row" gap={2}>
              <Text size="xs" tone="di">{t("subagents.detail.cost")}</Text>
              <Text size="xs" tone="tx" numeric>{formatDollars(language, focusEntry.cost)}</Text>
            </Stack>
          {/if}
        </Stack>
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
