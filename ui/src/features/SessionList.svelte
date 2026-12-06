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
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { formatDollars } from "../model/format";
import { filterSessions } from "../model/search";
import { costStartedOn, isOpen, type Session, sortRecent } from "../model/sessions";
import SessionRow from "./SessionRow.svelte";

interface Props {
  version: string;
  sessions: Session[];
  now: number;
  selected: string | null;
  onselect: (name: string) => void;
  onhide: () => void;
}

let { version, sessions, now, selected, onselect, onhide }: Props = $props();

const { t } = useLocale();
let query = $state("");
const matches = $derived(filterSessions(sessions, query));
const open = $derived(sortRecent(matches.filter(isOpen)));
const archived = $derived(matches.filter((session) => !isOpen(session)));
let showArchived = $state(false);
const spentToday = $derived(costStartedOn(sessions, new Date(now)));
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
          <SessionRow {session} {sessions} {now} active={session.name === selected} {onselect} />
        {/each}
      </SectionToggle>
    {/if}
    {#if archived.length > 0}
      <SectionToggle title={t("sidebar.archivedGroup")} bind:open={showArchived}>
        {#each archived as session (session.name)}
          <SessionRow {session} {sessions} {now} active={session.name === selected} {onselect} />
        {/each}
      </SectionToggle>
    {/if}
  {/if}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={2} padding={2} grow>
      <Text size="sm" tone="mu" numeric>{t("footer.today", { cost: formatDollars(spentToday) })}</Text>
      <Spacer />
    </Stack>
  {/snippet}
</Sidebar>
