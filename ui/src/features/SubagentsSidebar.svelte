<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Bot,
  Branch,
  Chip,
  GitBranch,
  Icon,
  IconButton,
  Indent,
  Kbd,
  ListFilter,
  ListItem,
  PanelLeft,
  SearchField,
  SectionLabel,
  Sidebar,
  Spacer,
  SquarePen,
  Stack,
  Text,
  UsersGlyph,
} from "../lib/ui";
import { shortcutKeysOf, shortcutOf } from "../model/commandShortcuts";
import { formatDollars } from "../model/format";
import { groupSessions } from "../model/groups";
import { pinStorage, readPinned } from "../model/pins";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { SubagentsMode } from "../model/registry";
import { titleOf } from "../model/sessions";
import { lastFlags, subagentCounts, subagentThread, topLevel } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import NotificationsDrawer from "./NotificationsDrawer.svelte";
import SubagentLine from "./SubagentLine.svelte";
import { statusLook } from "./status";

interface Props {
  workspace: Workspace;
  parent: string;
  focus: string;
  mode: SubagentsMode;
  version: string;
  overlay?: boolean;
  search?: HTMLInputElement | null;
  shortcuts: Record<string, string>;
  onhide: () => void;
  onnew: () => void;
  onsalon: (parent: string) => void;
  onfil: (parent: string, focus: string) => void;
  onlignee: (parent: string, focus: string) => void;
}

let {
  workspace,
  parent,
  focus,
  mode,
  version,
  overlay = false,
  search = $bindable(null),
  shortcuts,
  onhide,
  onnew,
  onsalon,
  onfil,
  onlignee,
}: Props = $props();
const { language, t } = useLocale();

let query = $state("");
let runningOnly = $state(false);
let pinned = $state<ReadonlySet<string>>(readPinned(pinStorage()));
const needle = $derived(query.trim().toLowerCase());
const countsByParent = $derived(subagentCounts(workspace.sessions));
const searchKeys = $derived(
  shortcutKeysOf(shortcutOf("palette", globalThis.navigator?.platform ?? "", shortcuts), t),
);

function matches(label: string): boolean {
  return needle === "" || label.toLowerCase().includes(needle);
}

function toggleRunning() {
  runningOnly = !runningOnly;
}

const roots = $derived(topLevel(workspace.sessions).filter((session) => matches(titleOf(session))));
const groups = $derived(groupSessions(roots, pinned));
const allThreads = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const threads = $derived(
  allThreads.filter(
    (entry) => matches(entry.task === "" ? entry.name : entry.task) && (!runningOnly || entry.status === "running"),
  ),
);
const lasts = $derived(lastFlags(threads));
const threadRows = $derived(threads.map((entry, index) => ({ entry, last: lasts[index] ?? true })));
const running = $derived(allThreads.filter((entry) => entry.status === "running").length);
const spend = $derived(workspace.spendToday);
const hostCount = $derived(workspace.hostRows.length);
</script>

{#snippet sessionRow(session: (typeof roots)[number])}
  <ListItem active={session.name === parent && focus === ""} onclick={() => onsalon(session.name)}>
    <Stack direction="row" align="center" gapCss="var(--space-6)" height="var(--space-16)">
      <Text size="xs" tone="di" fontSize="var(--fs-8)" weight={600}>{projectMonogram(projectMarkOf(session.project, workspace.projects))}</Text>
      <Text size="xs" tone="di" fontSize="var(--fs-11-5)" truncate>{session.project}</Text>
      <Spacer />
      <Text size="xs" tone="di" fontSize="var(--fs-11-5)">{t(statusLook[session.status].label)}</Text>
    </Stack>
    <Text tone={session.name === parent ? "fg" : "title"} fontSize="var(--fs-13)" lineHeight="var(--lh-19)" truncate>{titleOf(session)}</Text>
    <Stack direction="row" align="center" justify="between" gapCss="var(--space-7)" height="var(--space-17)">
      <Text size="xs" tone="di" fontSize="var(--fs-10-5)" mono truncate>{session.branch}</Text>
      <Stack direction="row" align="center" gapCss="var(--space-3)">
        <Icon glyph={Bot} size={12} tone="agent" />
        <Text size="xs" tone="di" fontSize="var(--fs-11)" numeric>{countsByParent.get(session.name) ?? 0}</Text>
      </Stack>
    </Stack>
  </ListItem>
{/snippet}

<Sidebar label={t("subagents.label")} fid="sous-agents-sidebar" {overlay} flush>
  {#snippet header()}
    <IconButton glyph={PanelLeft} label={t("sessions.hide")} onclick={onhide} />
    <Text weight={600} tone="fg">{t("sidebar.brand")}</Text>
    {#if version !== ""}
      <Chip size="xs">{version}</Chip>
    {/if}
    <NotificationsDrawer {workspace} />
  {/snippet}
  {#snippet children()}
    <Stack direction="row" align="center" gap={1} padding={2}>
      <SearchField bind:value={query} bind:ref={search} label={t("sessions.searchLabel")} placeholder={t("sessions.search")}>
        {#snippet hint()}
          {#each searchKeys as key}
            <Kbd decorative>{key}</Kbd>
          {/each}
        {/snippet}
      </SearchField>
      <IconButton glyph={ListFilter} label={t("subagents.filter")} active={runningOnly} onclick={toggleRunning} />
      <IconButton glyph={SquarePen} label={t("newSession.open")} onclick={onnew} />
    </Stack>
    {#if groups.pinned.length > 0}
      <SectionLabel>{t("sessions.groupPinned")}</SectionLabel>
      {#each groups.pinned as session (session.name)}
        {@render sessionRow(session)}
      {/each}
    {/if}
    {#if groups.recent.length > 0}
      <SectionLabel>{t("sessions.groupRecent")}</SectionLabel>
      {#each groups.recent as session (session.name)}
        {@render sessionRow(session)}
      {/each}
    {/if}
    <SectionLabel>
      {#snippet lead()}<Icon glyph={GitBranch} size={11} tone="di" />{/snippet}
      {t("lineage.label")}
    </SectionLabel>
    <ListItem active={mode === "lignee"} onclick={() => onlignee(parent, focus)}>
      <Text size="md" truncate>{t("lineage.running", { count: running })}</Text>
    </ListItem>
    <SectionLabel>
      {#snippet lead()}<Icon glyph={UsersGlyph} size={11} tone="di" />{/snippet}
      {t("subagents.threads")}
    </SectionLabel>
    {#each threadRows as row (row.entry.name)}
      <Indent depth={row.entry.depth}>
        <Branch child={row.entry.depth > 0} last={row.last}>
          <ListItem active={row.entry.name === focus} onclick={() => onfil(parent, row.entry.name)}>
            <SubagentLine name={row.entry.name} task={row.entry.task} status={row.entry.status} />
          </ListItem>
        </Branch>
      </Indent>
    {/each}
  {/snippet}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={2}>
      <Text size="xs" tone="di" numeric>{t(hostCount === 1 ? "subagents.footer.hosts.one" : "subagents.footer.hosts.many", { count: hostCount })}</Text>
      <Spacer />
      {#if spend !== null}
        <Text size="xs" tone="fg" numeric>{t("subagents.footer.today", { amount: formatDollars(language, spend) })}</Text>
      {/if}
    </Stack>
  {/snippet}
</Sidebar>
