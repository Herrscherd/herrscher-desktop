<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  ArrowLeft,
  ArrowRight,
  Card,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  Kbd,
  ListFilter,
  MessageSquare,
  PanelLeft,
  Pin,
  Search,
  SearchField,
  SectionToggle,
  Sidebar,
  Spacer,
  SquarePen,
  Stack,
  Text,
} from "../lib/ui";
import { shortcutKeysOf, shortcutOf } from "../model/commandShortcuts";
import { groupSessions } from "../model/groups";
import { shortVersion } from "../model/health";
import { nameSetStorage, pinnedStorageKey, readNames, toggleName, writeNames } from "../model/nameSets";
import type { NavigationHistory } from "../model/navigation.svelte";
import type { Registry } from "../model/registry.svelte";
import { searchSessions } from "../model/search";
import type { Session } from "../model/sessions";
import { faultReason, signalNames } from "../model/signals";
import { rootOf } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import NotificationsDrawer from "./NotificationsDrawer.svelte";
import ProfileFooter from "./ProfileFooter.svelte";
import SessionRow from "./SessionRow.svelte";
import SessionThreads from "./SessionThreads.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  version: string;
  selected: string | null;
  thread?: string | null;
  threadsShown: boolean;
  search?: HTMLInputElement | null;
  history: NavigationHistory;
  turnRunning: boolean;
  onselect: (name: string) => void;
  onthread: (root: string, name: string) => void;
  onprevious: () => void;
  onnext: () => void;
  onhide: () => void;
  onnew: () => void;
  overlay: boolean;
}

let {
  workspace,
  registry,
  version,
  selected,
  thread = null,
  threadsShown,
  search = $bindable(null),
  history,
  turnRunning,
  onselect,
  onthread,
  onprevious,
  onnext,
  onhide,
  onnew,
  overlay,
}: Props = $props();

const { language, t } = useLocale();
let query = $state("");
const root = $derived(selected === null || !threadsShown ? null : rootOf(workspace.sessions, selected));
const matches = $derived(searchSessions(workspace.sessions, query));
let pinned = $state<ReadonlySet<string>>(readNames(nameSetStorage(), pinnedStorageKey));
const groups = $derived(groupSessions(matches.roots, pinned));

function togglePin(name: string) {
  pinned = toggleName(pinned, name);
  writeNames(nameSetStorage(), pinnedStorageKey, pinned);
}
const searchKeys = $derived(
  shortcutKeysOf(shortcutOf("palette", globalThis.navigator?.platform ?? "", registry.shortcuts), t),
);
const offlineSince = $derived(workspace.connection.state === "offline" ? workspace.connection.since : null);
const knownAt = $derived(
  offlineSince === null
    ? ""
    : new Date(offlineSince).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }),
);
const faults = $derived(
  signalNames.flatMap((name) => {
    const fault = workspace.signalFaults[name];
    return fault === undefined ? [] : [{ name, fault }];
  }),
);

let showPinned = $state(true);
let showRecent = $state(true);
let showArchived = $state(false);
let liveOnly = $state(false);
</script>

{#snippet row(session: Session, isPinned: boolean)}
  <SessionRow
    {workspace}
    {registry}
    {session}
    sessions={workspace.sessions}
    active={session.name === selected}
    busy={session.name === workspace.selectedName && turnRunning}
    pinned={isPinned}
    {onselect}
    ontogglepin={() => togglePin(session.name)}
  />
  {@const found = matches.threads.get(session.name)}
  {#if session.name === root || found !== undefined}
    <SessionThreads
      {workspace}
      root={session.name}
      current={thread ?? selected}
      unfolded={session.name === root}
      {found}
      {liveOnly}
      {onthread}
    />
  {/if}
{/snippet}

<Sidebar label={t("sessions.label")} {overlay} width={288} fid="sous-agents-sidebar">
  {#snippet header()}
    <IconButton glyph={PanelLeft} glyphSize={16} label={t("sessions.hide")} onclick={onhide} />
    <Text weight={600} tone="fg" fontSize="var(--fs-13-5)" tracking="tight" paddingCss="0 0 0 var(--space-2)">{t("sidebar.brand")}</Text>
    {#if version !== ""}
      <Chip size="xs">{shortVersion(version)}</Chip>
    {/if}
    <Spacer />
    <NotificationsDrawer {workspace} />
    <IconButton glyph={ArrowLeft} size="sm" glyphSize={15} label={t("navigation.previous")} disabled={!history.hasPrevious} onclick={onprevious} />
    <IconButton glyph={ArrowRight} size="sm" glyphSize={15} label={t("navigation.next")} disabled={!history.hasNext} onclick={onnext} />
  {/snippet}
  <Stack direction="row" align="center" gapCss="var(--space-2)" paddingCss="0 var(--space-8) var(--space-4)">
    <SearchField
      raised
      bind:value={query}
      bind:ref={search}
      label={t("sessions.searchLabel")}
      placeholder={t("sessions.search")}
    >
      {#snippet hint()}
        {#each searchKeys as key}
          <Kbd decorative>{key}</Kbd>
        {/each}
      {/snippet}
    </SearchField>
    <IconButton
      glyph={ListFilter}
      label={t("subagents.filter")}
      active={liveOnly}
      onclick={() => {
        liveOnly = !liveOnly;
      }}
    />
    <IconButton glyph={SquarePen} label={t("newSession.open")} onclick={onnew} />
  </Stack>
  {#if offlineSince !== null}
    <Stack padding={2}>
      <Text size="xs" tone="warn">{t("sidebar.knownStates", { time: knownAt })}</Text>
    </Stack>
  {/if}
  {#if workspace.sessions.length === 0}
    <EmptyState glyph={MessageSquare} title={t("sessions.empty")} description={t("sessions.emptyHint")} />
  {:else if matches.roots.length === 0}
    <EmptyState glyph={Search} title={t("sessions.noMatch")} description={t("sessions.noMatchHint")} />
  {:else}
    {#if groups.pinned.length > 0}
      <SectionToggle title={t("sessions.groupPinned")} bind:open={showPinned}>
        {#snippet icon()}<Icon glyph={Pin} size={11} />{/snippet}
        {#each groups.pinned as session (session.name)}
          {@render row(session, true)}
        {/each}
      </SectionToggle>
    {/if}
    {#if groups.recent.length > 0}
      <SectionToggle title={t("sessions.groupRecent")} spaced={groups.pinned.length > 0} bind:open={showRecent}>
        {#each groups.recent as session (session.name)}
          {@render row(session, false)}
        {/each}
      </SectionToggle>
    {/if}
    {#if groups.archived.length > 0}
      <SectionToggle title={t("sidebar.archivedGroup")} spaced bind:open={showArchived}>
        {#each groups.archived as session (session.name)}
          {@render row(session, false)}
        {/each}
      </SectionToggle>
    {/if}
  {/if}
  {#if faults.length > 0}
    <Card tone="warn">
      {#each faults as { name, fault } (name)}
        <Text size="xs" tone="warn">{t("signals.line", { signal: t(`signal.${name}`), reason: faultReason(fault, t) })}</Text>
      {/each}
    </Card>
  {/if}
  {#snippet footer()}
    <ProfileFooter {workspace} {registry} />
  {/snippet}
</Sidebar>
