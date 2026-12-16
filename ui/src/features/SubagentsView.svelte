<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, ChannelInput, ChannelRow, ChannelSide, Chip, Column, Crumb, EmptyState, GitBranch, Icon, IconButton, ListItem, MessageSquare, Pane, ScrollArea, SectionLabel, Segmented, SidePanel, Spacer, Stack, Text, UsersGlyph, X } from "../lib/ui";
import { agentColorOf, channelMessages, channelRows } from "../model/channel";
import { loadGatewayChecks, loadHealthSnapshot, loadModels } from "../model/creation";
import { effortText } from "../model/efforts";
import type { GatewayCheck } from "../model/gateways";
import { defaultAccountOf, type HealthSnapshot } from "../model/health";
import { type ModelOption, modelLabelOf } from "../model/models";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { SubagentsMode } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { Salon } from "../model/salon.svelte";
import { type Session, statusTone, titleOf } from "../model/sessions";
import { launchedByText, type SideTab, subagentThread } from "../model/subagents";
import { groupTranscript } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import SalonChannel from "./SalonChannel.svelte";
import SubagentLignee from "./SubagentLignee.svelte";
import SubagentLine from "./SubagentLine.svelte";
import { statusLook } from "./status";
import TranscriptBlocks from "./TranscriptBlocks.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  parent: string;
  focus: string;
  mode: SubagentsMode;
  onconversation: () => void;
  onfil: (parent: string, focus: string) => void;
  onsalon: (parent: string) => void;
}

let { workspace, registry, parent, focus, mode, onconversation, onfil, onsalon }: Props = $props();
let sideTab = $state<SideTab>("agents");
const { language, t } = useLocale();
let models = $state<ModelOption[]>([]);
let health = $state<HealthSnapshot | null>(null);
let gatewayChecks = $state<GatewayCheck[]>([]);

const parentSession = $derived(workspace.sessions.find((session) => session.name === parent) ?? null);
const parentInfo = $derived(workspace.infoOf(parent));
const brand = $derived(registry.brandMark(parentSession?.agent ?? ""));
const parentAwaiting = $derived(workspace.awaitingApproval(parent));
const entries = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const salonAgents = $derived(parentSession === null ? [] : [parentSession, ...entries]);
const focusSession = $derived(focus === "" ? null : (workspace.sessions.find((session) => session.name === focus) ?? null));
const focusInfo = $derived(focusSession === null ? null : workspace.infoOf(focusSession.name));
const threadShown = $derived(mode !== "salon" && focusSession !== null);
const followed = $derived(
  threadShown ? [parent, focus] : salonAgents.map((agent) => agent.name),
);
const salon = untrack(() => new Salon());
const focusLaunch = $derived(focusSession === null ? "" : launchedByText(workspace.sessions, focusSession, language, t));
const focusTranscript = $derived(threadShown ? (salon.transcripts[focus] ?? null) : null);
const blocks = $derived(focusTranscript === null ? [] : groupTranscript(focusTranscript.entries));
const parentTranscript = $derived(threadShown ? (salon.transcripts[parent] ?? null) : null);
const parentBlocks = $derived(parentTranscript === null ? [] : groupTranscript(parentTranscript.entries));
const threadMessages = $derived(channelMessages(channelRows([focus], salon.transcripts, salon.arrivals), parent));

function letterOf(name: string): string {
  return name.charAt(0).toUpperCase();
}

$effect(() => {
  salon.sync(followed);
});

$effect(() => {
  let stale = false;
  void Promise.all([loadModels(language), loadHealthSnapshot(language), loadGatewayChecks(language)]).then(
    ([listing, healthReading, gatewayReading]) => {
      if (stale) {
        return;
      }
      if (listing.ok) {
        models = listing.items;
      }
      if (healthReading.ok) {
        health = healthReading.value;
      }
      if (gatewayReading.ok) {
        gatewayChecks = gatewayReading.value;
      }
    },
  );
  return () => {
    stale = true;
  };
});

function accountOf(session: Session): string {
  return session.account !== "" ? session.account : defaultAccountOf(health, session.agent);
}
onDestroy(() => salon.close());
</script>

{#if threadShown && focusSession !== null}
  <Stack direction="column" grow relative gapCss="normal" fid="sous-agents-fil">
    <Pane label={t("subagents.label")} fid="sous-agents-top">
      {#snippet header()}
        <Stack direction="row" align="center" gap={2}>
          {#if focusInfo !== null && focusInfo.project !== ""}
            <Crumb initials={projectMonogram(projectMarkOf(focusInfo.project, workspace.projects))} project={focusInfo.project} title={titleOf(parentSession ?? focusSession)} quiet />
          {:else}
            <Text size="md" tone="tx" truncate>{titleOf(parentSession ?? focusSession)}</Text>
          {/if}
          {#if parentAwaiting}
            <Chip tone="warn" size="xs">{t("subagents.awaiting")}</Chip>
          {/if}
        </Stack>
      {/snippet}
      {#if mode === "fil"}
        <Stack direction="row" grow>
          <ScrollArea label={t("conversation.label")} stickToEnd>
            {#if parentSession !== null && parentBlocks.length > 0}
              <Column>
                <TranscriptBlocks
                  blocks={parentBlocks}
                  agent={parentSession.agent}
                  account={accountOf(parentSession)}
                  model={modelLabelOf(models, parentSession.agent, parentInfo?.model ?? "")}
                  effort={effortText(parentInfo?.effort ?? "", t)}
                  liveActivity={null}
                  daemonNow={workspace.daemonNow}
                  {gatewayChecks}
                />
              </Column>
            {/if}
          </ScrollArea>
          <ChannelSide title={titleOf(focusSession)} count={String(threadMessages.length)} basis={440}>
            <ScrollArea label={titleOf(focusSession)} stickToEnd>
              {#if focusLaunch !== ""}
                <Text size="xs" tone="di">{t("subagents.banner", { launch: focusLaunch })}</Text>
              {/if}
              {#each threadMessages as message (message.key)}
                <ChannelRow
                  name={message.name}
                  letter={letterOf(message.name)}
                  color={agentColorOf(message.name)}
                  principal={message.principal}
                  mark={message.principal ? brand : null}
                  text={message.text}
                />
              {/each}
            </ScrollArea>
            <ChannelInput label={titleOf(focusSession)} placeholder={t("subagents.threadComposer", { name: titleOf(focusSession) })} />
          </ChannelSide>
        </Stack>
      {:else}
      {#if mode !== "lignee"}
        <Stack direction="row" align="center" gap={2} padding={2} height={40}>
          <Icon glyph={UsersGlyph} size={13} tone="agent" />
          <Text size="sm" tone="fg" weight={600} truncate>{titleOf(focusSession)}</Text>
          {#if focusLaunch !== ""}
            <Text size="xs" tone="di" truncate>{t("subagents.banner", { launch: focusLaunch })}</Text>
          {/if}
          <Spacer />
          <Icon glyph={statusLook[focusSession.status].glyph} size={12} tone={statusTone(focusSession.status)} />
        </Stack>
      {/if}
      <Stack direction="row" grow>
        <ScrollArea label={t("conversation.label")} stickToEnd>
          {#if mode === "lignee" && parentSession !== null && focusSession !== null}
            <Column>
              <Stack direction="row" align="center" gap={3} padding={3}>
                <Icon glyph={GitBranch} size={14} tone="agent" />
                <Stack direction="column" grow gap={1}>
                  <Text size="sm" tone="tx">{t("subagents.launchCard.title", { launch: focusLaunch, title: titleOf(parentSession) })}</Text>
                  <Text size="xs" tone="di">{t("subagents.launchCard.hint", { name: titleOf(focusSession) })}</Text>
                </Stack>
                <Button variant="secondary" size="sm" onclick={onconversation}>{t("subagents.launchCard.back")}</Button>
              </Stack>
            </Column>
          {/if}
          {#if blocks.length === 0}
            <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
          {:else}
            <Column>
              <TranscriptBlocks
                {blocks}
                agent={focusSession.agent}
                account={accountOf(focusSession)}
                model={modelLabelOf(models, focusSession.agent, focusInfo?.model ?? "")}
                effort={effortText(focusInfo?.effort ?? "", t)}
                liveActivity={null}
                daemonNow={workspace.daemonNow}
                {gatewayChecks}
                thread
                {brand}
              />
            </Column>
          {/if}
        </ScrollArea>
        {#if mode === "lignee" && focusSession !== null}
          <SidePanel label={t("subagents.lineage")} flush>
            {#snippet header()}
              <Segmented
                label={t("subagents.lineage")}
                options={[
                  { value: "context", label: t("subagents.side.context") },
                  { value: "git", label: t("subagents.detail.git") },
                  { value: "agents", label: t("subagents.side.agents") },
                ]}
                value={sideTab}
                onselect={(value) => (sideTab = value)}
              />
              <Spacer />
              <IconButton glyph={X} label={t("subagents.side.close")} onclick={() => onfil(parent, focus)} />
            {/snippet}
            <SubagentLignee
              sessions={workspace.sessions}
              session={focusSession}
              info={focusInfo}
              {models}
              daemonNow={workspace.daemonNow}
              brand={brand}
              tab={sideTab}
              onbringback={(name) => workspace.select(name)}
              onstop={(name) => void workspace.interrupt(name)}
            />
          </SidePanel>
        {/if}
      </Stack>
      {/if}
    </Pane>
  </Stack>
{:else}
  <Stack direction="column" grow relative gapCss="normal" fid="sous-agents-salon">
    <Pane label={t("subagents.label")} fid="sous-agents-top">
      {#snippet header()}
        {#if parentSession !== null}
          <Text size="md" tone="tx" truncate>{titleOf(parentSession)}</Text>
          <Segmented
            label={t("conversation.label")}
            options={[
              { value: "conversation", label: t("conversation.tab") },
              { value: "coulisses", label: t("salon.tab") },
            ]}
            value="coulisses"
            onselect={(value) => {
              if (value === "conversation") {
                onconversation();
              }
            }}
          />
        {/if}
      {/snippet}
      <Stack direction="row" grow>
        <Stack direction="column" basisCss="220px" padding={2} gap={1}>
          <SectionLabel>{t("subagents.salons")}</SectionLabel>
          <ListItem active={focus === ""} onclick={() => onsalon(parent)}>
            <Text size="md" truncate>{t("salon.tab")}</Text>
            <Spacer />
            <Text size="xs" tone="di" numeric>{entries.length}</Text>
          </ListItem>
          <SectionLabel>{t("subagents.threads")}</SectionLabel>
          {#each entries as entry (entry.name)}
            <ListItem active={entry.name === focus} onclick={() => onfil(parent, entry.name)}>
              <SubagentLine name={entry.name} task={entry.task} status={entry.status} />
            </ListItem>
          {/each}
        </Stack>
        {#if entries.length === 0}
          <EmptyState glyph={MessageSquare} title={t("subagents.empty")} />
        {:else}
          <SalonChannel {salon} parent={parent} agents={salonAgents} {brand} />
        {/if}
      </Stack>
    </Pane>
  </Stack>
{/if}
