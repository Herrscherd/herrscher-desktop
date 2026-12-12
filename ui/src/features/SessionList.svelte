<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Card,
  Chip,
  EmptyState,
  IconButton,
  Indent,
  ListItem,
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
import { pausedReasonLabel } from "../model/cap";
import { formatDollars } from "../model/format";
import { groupSessions } from "../model/groups";
import { pinStorage, readPinned, togglePinned, writePinned } from "../model/pins";
import { filterSessions } from "../model/search";
import type { Session } from "../model/sessions";
import type { SignalFault } from "../model/signals";
import { signalNames } from "../model/signals";
import { lineageRows, topLevel } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import NotificationsDrawer from "./NotificationsDrawer.svelte";
import SessionRow from "./SessionRow.svelte";
import SubagentLine from "./SubagentLine.svelte";

interface Props {
  workspace: Workspace;
  version: string;
  now: number;
  selected: string | null;
  turnRunning: boolean;
  onselect: (name: string) => void;
  onhide: () => void;
  onnew: () => void;
  overlay: boolean;
}

let { workspace, version, now, selected, turnRunning, onselect, onhide, onnew, overlay }: Props = $props();

const { language, t } = useLocale();
let query = $state("");
const roots = $derived(topLevel(workspace.sessions));
const matches = $derived(filterSessions(roots, query));
let pinned = $state<ReadonlySet<string>>(readPinned(pinStorage()));
const groups = $derived(groupSessions(matches, pinned));

function togglePin(name: string) {
  pinned = togglePinned(pinned, name);
  writePinned(pinStorage(), pinned);
}
const matchedNames = $derived(new Set(filterSessions(workspace.sessions, query).map((session) => session.name)));
const lineage = $derived(lineageRows(workspace.sessions).filter((row) => matchedNames.has(row.session.name)));
const spend = $derived(workspace.spend24h);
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

function pausedReasonOf(session: Session): string {
  return session.usage?.pausedReason ?? "";
}

function faultReason(fault: SignalFault): string {
  return fault.kind === "refused" ? fault.reason : t(`failure.${fault.failure.code}`);
}
let showPinned = $state(true);
let showRecent = $state(true);
let showArchived = $state(false);
let showLineage = $state(true);
</script>

<Sidebar label={t("sessions.label")} {overlay}>
  {#snippet header()}
    <IconButton glyph={PanelLeft} label={t("sessions.hide")} onclick={onhide} />
    <Text weight={600} tone="fg">{t("sidebar.brand")}</Text>
    {#if version !== ""}
      <Chip size="xs">{version}</Chip>
    {/if}
    <NotificationsDrawer {workspace} />
  {/snippet}
  <Stack direction="row" align="center" gap={1} padding={2}>
    <SearchField
      bind:value={query}
      label={t("sessions.searchLabel")}
      placeholder={t("sessions.search")}
    />
    <IconButton glyph={SquarePen} label={t("newSession.open")} onclick={onnew} />
  </Stack>
  {#if offlineSince !== null}
    <Stack padding={2}>
      <Text size="xs" tone="warn">{t("sidebar.knownStates", { time: knownAt })}</Text>
    </Stack>
  {/if}
  {#if roots.length === 0}
    <EmptyState glyph={MessageSquare} title={t("sessions.empty")} description={t("sessions.emptyHint")} />
  {:else if matches.length === 0}
    <EmptyState glyph={Search} title={t("sessions.noMatch")} description={t("sessions.noMatchHint")} />
  {:else}
    {#if groups.pinned.length > 0}
      <SectionToggle title={t("sessions.groupPinned")} bind:open={showPinned}>
        {#each groups.pinned as session (session.name)}
          <SessionRow
            {workspace}
            {session}
            sessions={workspace.sessions}
            {now}
            active={session.name === selected}
            busy={session.name === selected && turnRunning}
            pinned
            {onselect}
            ontogglepin={() => togglePin(session.name)}
          />
        {/each}
      </SectionToggle>
    {/if}
    {#if groups.recent.length > 0}
      <SectionToggle title={t("sessions.groupRecent")} bind:open={showRecent}>
        {#each groups.recent as session (session.name)}
          <SessionRow
            {workspace}
            {session}
            sessions={workspace.sessions}
            {now}
            active={session.name === selected}
            busy={session.name === selected && turnRunning}
            pinned={false}
            {onselect}
            ontogglepin={() => togglePin(session.name)}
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
            pinned={false}
            {onselect}
            ontogglepin={() => togglePin(session.name)}
          />
        {/each}
      </SectionToggle>
    {/if}
  {/if}
  {#if lineage.length > 0}
    <SectionToggle title={t("lineage.group")} bind:open={showLineage}>
      {#each lineage as row (row.session.name)}
        <Indent depth={row.depth}>
          <ListItem active={row.session.name === selected} onclick={() => onselect(row.session.name)}>
            <SubagentLine name={row.session.name} task={row.session.task} status={row.session.status} />
            {#if row.session.status === "paused" && pausedReasonOf(row.session) !== ""}
              <Text size="xs" tone="warn" truncate>{pausedReasonLabel(pausedReasonOf(row.session), t)}</Text>
            {/if}
          </ListItem>
        </Indent>
      {/each}
    </SectionToggle>
  {/if}
  {#if faults.length > 0}
    <Card tone="warn">
      {#each faults as { name, fault } (name)}
        <Text size="xs" tone="warn">{t("signals.line", { signal: t(`signal.${name}`), reason: faultReason(fault) })}</Text>
      {/each}
    </Card>
  {/if}
  {#snippet footer()}
    {#if spend !== null}
      <Text size="xs" tone="di">{t("sessions.spend24h")}</Text>
      <Spacer />
      <Text size="xs" tone="fg" numeric>{formatDollars(language, spend)}</Text>
    {/if}
  {/snippet}
</Sidebar>
