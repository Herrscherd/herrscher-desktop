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
  SquarePen,
  Stack,
  Text,
} from "../lib/ui";
import { formatDollars } from "../model/format";
import { costStartedToday, groupSessions } from "../model/groups";
import { filterSessions } from "../model/search";
import { topLevel } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import SessionRow from "./SessionRow.svelte";

interface Props {
  workspace: Workspace;
  version: string;
  now: number;
  selected: string | null;
  turnRunning: boolean;
  onselect: (name: string) => void;
  onhide: () => void;
  onnew: () => void;
}

let { workspace, version, now, selected, turnRunning, onselect, onhide, onnew }: Props = $props();

const { language, t } = useLocale();
let query = $state("");
const roots = $derived(topLevel(workspace.sessions));
const matches = $derived(filterSessions(roots, query));
const groups = $derived(groupSessions(matches));
const todayCost = $derived(costStartedToday(workspace.sessions, now));
let showRunning = $state(true);
let showPaused = $state(true);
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
    {#if groups.running.length > 0}
      <SectionToggle title={t("sessions.groupRunning")} bind:open={showRunning}>
        {#each groups.running as session (session.name)}
          <SessionRow
            {workspace}
            {session}
            sessions={workspace.sessions}
            {now}
            active={session.name === selected}
            busy={session.name === selected && turnRunning}
            {onselect}
          />
        {/each}
      </SectionToggle>
    {/if}
    {#if groups.paused.length > 0}
      <SectionToggle title={t("sessions.groupPaused")} bind:open={showPaused}>
        {#each groups.paused as session (session.name)}
          <SessionRow
            {workspace}
            {session}
            sessions={workspace.sessions}
            {now}
            active={session.name === selected}
            busy={false}
            {onselect}
          />
        {/each}
      </SectionToggle>
    {/if}
    {#if groups.archived.length > 0}
      <SectionToggle title={t("sidebar.archivedGroup")} bind:open={showArchived}>
        {#each groups.archived as session (session.name)}
          <SessionRow
            {workspace}
            {session}
            sessions={workspace.sessions}
            {now}
            active={session.name === selected}
            busy={false}
            {onselect}
          />
        {/each}
      </SectionToggle>
    {/if}
  {/if}
  {#snippet footer()}
    <Text size="xs" tone="di">{t("sessions.costToday")}</Text>
    <Spacer />
    <Text size="xs" tone="fg" numeric>{formatDollars(language, todayCost)}</Text>
  {/snippet}
</Sidebar>
