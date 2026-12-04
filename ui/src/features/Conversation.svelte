<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Card,
  ChevronRight,
  Chip,
  Column,
  Composer,
  EmptyState,
  Icon,
  IconButton,
  LoaderCircle,
  MessageSquare,
  Pane,
  PanelLeft,
  PanelRight,
  ScrollArea,
  Spacer,
  Step,
  Text,
  Unplug,
} from "../lib/ui";
import { isTurnRunning } from "../model/events";
import type { Workspace } from "../model/workspace.svelte";
import { statusLook } from "./status";
import TranscriptEntry from "./TranscriptEntry.svelte";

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
const running = $derived(isTurnRunning(transcript));
const archived = $derived(session?.status === "archived");
</script>

<Pane label={t("conversation.label")}>
  {#snippet header()}
    {#if !sidebarOpen}
      <IconButton glyph={PanelLeft} label={t("sessions.show")} onclick={onshowsidebar} />
    {/if}
    {#if session}
      <Text tone="mu" truncate>{session.project === "" ? t("session.noProject") : session.project}</Text>
      <Icon glyph={ChevronRight} size={14} tone="di" />
      <Text tone="fg" weight={500} truncate>{session.name}</Text>
      <Chip tone={statusLook[session.status].tone}>{t(statusLook[session.status].label)}</Chip>
      <Spacer />
      <IconButton
        glyph={PanelRight}
        label={panelOpen ? t("panel.hide") : t("panel.show")}
        active={panelOpen}
        onclick={ontogglepanel}
      />
    {/if}
  {/snippet}
  {#if session}
    <ScrollArea label={t("conversation.label")} stickToEnd>
      {#if transcript.entries.length === 0}
        <EmptyState glyph={MessageSquare} title={t("conversation.empty")} description={t("conversation.emptyHint")} />
      {:else}
        <Column>
          {#each transcript.entries as entry (entry.key)}
            <TranscriptEntry {entry} />
          {/each}
          {#if running}
            <Step glyph={LoaderCircle} spin>{transcript.activity === "" ? t("conversation.working") : transcript.activity}</Step>
          {/if}
        </Column>
      {/if}
    </ScrollArea>
    {#if workspace.followFailure}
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
    <Composer
      bind:value={workspace.draft}
      label={t("composer.label")}
      placeholder={archived ? t("composer.archived") : t("composer.placeholder")}
      sendLabel={t("composer.send")}
      disabled={archived}
      busy={workspace.sending}
      onsubmit={(text) => workspace.send(text)}
    />
  {:else}
    <EmptyState glyph={MessageSquare} title={t("conversation.pick")} description={t("conversation.pickHint")} />
  {/if}
</Pane>
