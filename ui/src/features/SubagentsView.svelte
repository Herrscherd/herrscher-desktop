<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Column, Crumb, EmptyState, Icon, MessageSquare, Pane, ScrollArea, Spacer, Stack, Text, UsersGlyph } from "../lib/ui";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { SubagentsMode } from "../model/registry";
import { Salon } from "../model/salon.svelte";
import { statusTone, titleOf } from "../model/sessions";
import { launchedByText, subagentThread } from "../model/subagents";
import { groupTranscript } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import SalonFeed from "./SalonFeed.svelte";
import SubagentLignee from "./SubagentLignee.svelte";
import { statusLook } from "./status";
import TranscriptBlocks from "./TranscriptBlocks.svelte";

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
const focusInfo = $derived(focusSession === null ? null : workspace.infoOf(focusSession.name));
const threadShown = $derived(mode !== "salon" && focusSession !== null);
const followed = $derived(
  threadShown ? [focus] : salonAgents.map((agent) => agent.name),
);
const salon = untrack(() => new Salon());
const focusLaunch = $derived(focusSession === null ? "" : launchedByText(workspace.sessions, focusSession, language, t));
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
    <Stack direction="row" align="center" gap={2} padding={2} height={40}>
      <Icon glyph={UsersGlyph} size={13} tone="agent" />
      <Text size="sm" tone="fg" weight={600} truncate>{titleOf(focusSession)}</Text>
      {#if focusLaunch !== ""}
        <Text size="xs" tone="di" truncate>{t("subagents.banner", { launch: focusLaunch })}</Text>
      {/if}
      <Spacer />
      <Icon glyph={statusLook[focusSession.status].glyph} size={12} tone={statusTone(focusSession.status)} />
    </Stack>
    <Stack direction="row" grow fid="sous-agents-fil">
      <ScrollArea label={t("conversation.label")} stickToEnd>
        {#if blocks.length === 0}
          <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
        {:else}
          <Column>
            <TranscriptBlocks
              {blocks}
              agent={focusSession.agent}
              account={focusSession.account}
              model={focusInfo?.model ?? ""}
              effort={focusInfo?.effort ?? ""}
              liveActivity={null}
              daemonNow={workspace.daemonNow}
            />
          </Column>
        {/if}
      </ScrollArea>
      {#if mode === "lignee" && focusSession !== null}
        <SubagentLignee sessions={workspace.sessions} session={focusSession} info={focusInfo} />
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
