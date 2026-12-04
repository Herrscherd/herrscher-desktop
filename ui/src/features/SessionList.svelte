<script lang="ts">
import { useLocale } from "../i18n/context";
import { Dot, EmptyState, IconButton, MessageSquare, PanelLeft, SectionToggle, Sidebar, Spacer, Stack, Text } from "../lib/ui";
import { isOpen, type Session } from "../model/sessions";
import type { Connection } from "../model/workspace.svelte";
import SessionRow from "./SessionRow.svelte";

interface Props {
  sessions: Session[];
  selected: string | null;
  connection: Connection;
  onselect: (name: string) => void;
  onhide: () => void;
}

let { sessions, selected, connection, onselect, onhide }: Props = $props();

const { t } = useLocale();
const open = $derived(sessions.filter(isOpen));
const archived = $derived(sessions.filter((session) => !isOpen(session)));
let showArchived = $state(false);
const connectionTone = $derived(
  connection.state === "online" ? "ok" : connection.state === "offline" ? "err" : "idle",
);
</script>

<Sidebar label={t("sessions.label")}>
  {#snippet header()}
    <Stack direction="row" align="center" gap={2} padding={1} grow>
      <Text weight={500} tone="fg">{t("sessions.title")}</Text>
      <Text size="sm" tone="di" numeric>{sessions.length}</Text>
    </Stack>
    <IconButton glyph={PanelLeft} label={t("sessions.hide")} onclick={onhide} />
  {/snippet}
  {#if sessions.length === 0}
    <EmptyState glyph={MessageSquare} title={t("sessions.empty")} description={t("sessions.emptyHint")} />
  {:else}
    <SectionToggle title={t("sessions.open")} count={open.length}>
      {#each open as session (session.name)}
        <SessionRow {session} active={session.name === selected} {onselect} />
      {/each}
    </SectionToggle>
    {#if archived.length > 0}
      <SectionToggle title={t("sessions.archived")} count={archived.length} bind:open={showArchived}>
        {#each archived as session (session.name)}
          <SessionRow {session} active={session.name === selected} {onselect} />
        {/each}
      </SectionToggle>
    {/if}
  {/if}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={2} padding={2} grow>
      <Dot tone={connectionTone} />
      <Text size="sm" tone="mu">{t(`daemon.${connection.state}`)}</Text>
      <Spacer />
    </Stack>
  {/snippet}
</Sidebar>
