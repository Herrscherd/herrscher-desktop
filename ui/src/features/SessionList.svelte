<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Chip,
  Dot,
  EmptyState,
  IconButton,
  MessageSquare,
  PanelLeft,
  Search,
  SearchField,
  SectionToggle,
  Sidebar,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { filterSessions } from "../model/search";
import { isOpen, type Session } from "../model/sessions";
import type { Connection } from "../model/workspace.svelte";
import SessionRow from "./SessionRow.svelte";

interface Props {
  version: string;
  sessions: Session[];
  selected: string | null;
  connection: Connection;
  onselect: (name: string) => void;
  onhide: () => void;
}

let { version, sessions, selected, connection, onselect, onhide }: Props = $props();

const { t } = useLocale();
let query = $state("");
const matches = $derived(filterSessions(sessions, query));
const open = $derived(matches.filter(isOpen));
const archived = $derived(matches.filter((session) => !isOpen(session)));
let showArchived = $state(false);
const connectionTone = $derived(
  connection.state === "online" ? "ok" : connection.state === "offline" ? "err" : "idle",
);
</script>

<Sidebar label={t("sessions.label")}>
  {#snippet header()}
    <IconButton glyph={PanelLeft} label={t("sessions.hide")} onclick={onhide} />
    <Text weight={600} tone="fg">{t("sidebar.brand")}</Text>
    {#if version !== ""}
      <Chip size="xs">{version}</Chip>
    {/if}
  {/snippet}
  <Stack direction="row" align="center" gap={1} padding={2}>
    <SearchField
      bind:value={query}
      label={t("sessions.searchLabel")}
      placeholder={t("sessions.search")}
      shortcutModifier={t("search.shortcutModifier")}
      shortcutKey={t("search.shortcutKey")}
    />
  </Stack>
  {#if sessions.length === 0}
    <EmptyState glyph={MessageSquare} title={t("sessions.empty")} description={t("sessions.emptyHint")} />
  {:else if matches.length === 0}
    <EmptyState glyph={Search} title={t("sessions.noMatch")} description={t("sessions.noMatchHint")} />
  {:else}
    {#if open.length > 0}
      <SectionToggle title={t("sessions.open")}>
        {#each open as session (session.name)}
          <SessionRow {session} active={session.name === selected} {onselect} />
        {/each}
      </SectionToggle>
    {/if}
    {#if archived.length > 0}
      <SectionToggle title={t("sessions.archived")} bind:open={showArchived}>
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
