<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Chip,
  EmptyState,
  IconButton,
  MessageSquare,
  PanelLeft,
  Search,
  SearchField,
  SectionToggle,
  Sidebar,
  SquarePen,
  Stack,
  Text,
} from "../lib/ui";
import { filterSessions } from "../model/search";
import { isOpen, type Session, sortRecent, topLevel } from "../model/sessions";
import SessionRow from "./SessionRow.svelte";

interface Props {
  version: string;
  sessions: Session[];
  now: number;
  selected: string | null;
  turnRunning: boolean;
  onselect: (name: string) => void;
  onhide: () => void;
  onnew: () => void;
}

let { version, sessions, now, selected, turnRunning, onselect, onhide, onnew }: Props = $props();

const { t } = useLocale();
let query = $state("");
const roots = $derived(topLevel(sessions));
const matches = $derived(filterSessions(roots, query));
const open = $derived(sortRecent(matches.filter(isOpen)));
const archived = $derived(matches.filter((session) => !isOpen(session)));
let showArchived = $state(false);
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
    <IconButton glyph={SquarePen} label={t("newSession.open")} onclick={onnew} />
  </Stack>
  {#if roots.length === 0}
    <EmptyState glyph={MessageSquare} title={t("sessions.empty")} description={t("sessions.emptyHint")} />
  {:else if matches.length === 0}
    <EmptyState glyph={Search} title={t("sessions.noMatch")} description={t("sessions.noMatchHint")} />
  {:else}
    {#if open.length > 0}
      <SectionToggle title={t("sessions.open")}>
        {#each open as session (session.name)}
          <SessionRow
            {session}
            {sessions}
            {now}
            active={session.name === selected}
            busy={session.name === selected && turnRunning}
            {onselect}
          />
        {/each}
      </SectionToggle>
    {/if}
    {#if archived.length > 0}
      <SectionToggle title={t("sidebar.archivedGroup")} bind:open={showArchived}>
        {#each archived as session (session.name)}
          <SessionRow
            {session}
            {sessions}
            {now}
            active={session.name === selected}
            busy={session.name === selected && turnRunning}
            {onselect}
          />
        {/each}
      </SectionToggle>
    {/if}
  {/if}
</Sidebar>
