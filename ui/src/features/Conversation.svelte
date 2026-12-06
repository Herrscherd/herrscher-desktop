<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Badge,
  Button,
  Card,
  ChevronRight,
  Chip,
  Column,
  Composer,
  DashedNote,
  EmptyState,
  Icon,
  IconButton,
  LoaderCircle,
  MessageSquare,
  Pane,
  PanelLeft,
  PanelRight,
  QueuedLine,
  ScrollArea,
  Spacer,
  Step,
  Text,
  Unplug,
} from "../lib/ui";
import { isTurnRunning } from "../model/events";
import { initials, subagentsOf } from "../model/sessions";
import { groupTranscript } from "../model/transcript";
import type { Workspace } from "../model/workspace.svelte";
import AgentTurn from "./AgentTurn.svelte";
import ComposerContext from "./ComposerContext.svelte";
import LinkBanner from "./LinkBanner.svelte";
import { statusLook } from "./status";
import UserTurn from "./UserTurn.svelte";

interface Props {
  workspace: Workspace;
  sidebarOpen: boolean;
  panelOpen: boolean;
  onshowsidebar: () => void;
  ontogglepanel: () => void;
}

let { workspace, sidebarOpen, panelOpen, onshowsidebar, ontogglepanel }: Props = $props();

const { t } = useLocale();
const session = $derived(workspace.selected);
const transcript = $derived(workspace.transcript);
const blocks = $derived(groupTranscript(transcript.entries));
const running = $derived(isTurnRunning(transcript));
const project = $derived(session ? (session.project === "" ? t("session.noProject") : session.project) : "");
const archived = $derived(session?.status === "archived");
const subagents = $derived(session ? subagentsOf(workspace.sessions, session.name) : []);
const offline = $derived(!workspace.online);
const queued = $derived(
  workspace.queued !== null && workspace.queued.session === session?.name ? workspace.queued : null,
);
</script>

<Pane label={t("conversation.label")}>
  {#snippet header()}
    {#if !sidebarOpen}
      <IconButton glyph={PanelLeft} label={t("sessions.show")} onclick={onshowsidebar} />
    {/if}
    {#if session}
      <Badge text={initials(project)} />
      <Text tone="mu" truncate>{project}</Text>
      <Icon glyph={ChevronRight} size={14} tone="di" />
      <Text tone="fg" weight={500} truncate>{session.task === "" ? session.name : session.task}</Text>
      {#if offline}
        <Chip>{t("daemon.offlineChip")}</Chip>
      {:else}
        <Chip tone={statusLook[session.status].tone}>{t(statusLook[session.status].label)}</Chip>
      {/if}
      <Spacer />
      <IconButton
        glyph={PanelRight}
        label={panelOpen ? t("panel.hide") : t("panel.show")}
        active={panelOpen}
        onclick={ontogglepanel}
      />
    {/if}
  {/snippet}
  <LinkBanner {workspace} />
  {#if session}
    <ScrollArea label={t("conversation.label")} stickToEnd>
      {#if transcript.entries.length === 0}
        <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
      {:else}
        <Column>
          {#each blocks as block (block.key)}
            {#if block.kind === "user"}
              <UserTurn text={block.entry.text} />
            {:else}
              <AgentTurn agent={session.agent} items={block.items} />
            {/if}
          {/each}
          {#if running && !offline}
            <Step glyph={LoaderCircle} spin>{transcript.activity === "" ? t("conversation.working") : transcript.activity}</Step>
          {/if}
          {#if offline}
            <DashedNote>{t("conversation.resumeLater")}</DashedNote>
          {/if}
        </Column>
      {/if}
    </ScrollArea>
    {#if workspace.followFailure && !offline}
      <Column>
        <Card tone="warn">
          <Step glyph={Unplug} tone="warn">{t("conversation.followLost")}</Step>
        </Card>
      </Column>
    {/if}
    {#if workspace.sendNotice}
      <Column>
        <Card tone="err">
          <Text size="md" weight={500} tone="fg">{t("composer.refused")}</Text>
          <Text size="md" tone="mu">
            {workspace.sendNotice.kind === "refused"
              ? workspace.sendNotice.reason
              : t(`failure.${workspace.sendNotice.failure.code}`)}
          </Text>
        </Card>
      </Column>
    {/if}
    {#if queued}
      <Column>
        <QueuedLine label={t("composer.queued")} text={queued.text}>
          {#snippet actions()}
            <Button variant="ghost" size="sm" onclick={() => workspace.unqueue()}>{t("composer.unqueue")}</Button>
          {/snippet}
        </QueuedLine>
      </Column>
    {/if}
    <ComposerContext {session} {subagents} />
    <Composer
      bind:value={workspace.draft}
      label={t("composer.label")}
      placeholder={archived ? t("composer.archived") : offline ? t("composer.offline") : t("composer.placeholder")}
      sendLabel={t("composer.send")}
      disabled={archived || queued !== null}
      busy={workspace.sending}
      onsubmit={(text) => workspace.send(text)}
    />
  {:else}
    <EmptyState glyph={MessageSquare} title={t("conversation.pick")} description={t("conversation.pickHint")} />
  {/if}
</Pane>
