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
  SquarePen,
  Stack,
  Text,
  UsersGlyph,
} from "../lib/ui";
import type { SubagentsMode } from "../model/registry";
import { titleOf } from "../model/sessions";
import { subagentsOf, subagentThread } from "../model/subagents";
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
  onhide: () => void;
  onnew: () => void;
  onsalon: (parent: string) => void;
  onfil: (parent: string, focus: string) => void;
  onlignee: (parent: string, focus: string) => void;
}

let { workspace, parent, focus, mode, version, overlay = false, onhide, onnew, onsalon, onfil, onlignee }: Props = $props();
const { t } = useLocale();

let query = $state("");
let runningOnly = $state(false);
let searchInput: HTMLInputElement | null = $state(null);
const needle = $derived(query.trim().toLowerCase());

function matches(label: string): boolean {
  return needle === "" || label.toLowerCase().includes(needle);
}

function focusSearch(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput?.focus();
  }
}

function toggleRunning() {
  runningOnly = !runningOnly;
}

const salons = $derived(
  workspace.sessions.filter((session) => subagentsOf(workspace.sessions, session.name).length > 0 && matches(titleOf(session))),
);
const allThreads = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const threads = $derived(
  allThreads.filter(
    (entry) => matches(entry.task === "" ? entry.name : entry.task) && (!runningOnly || entry.status === "running"),
  ),
);
const threadRows = $derived(
  threads.map((entry, index) => ({
    entry,
    last: index === threads.length - 1 || (threads[index + 1]?.depth ?? 0) <= entry.depth,
  })),
);
const running = $derived(allThreads.filter((entry) => entry.status === "running").length);
const hostCount = $derived(workspace.hostRows.length);
</script>

<svelte:window onkeydown={focusSearch} />

<Sidebar label={t("subagents.label")} fid="sous-agents-sidebar" {overlay}>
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
      <SearchField bind:value={query} bind:ref={searchInput} label={t("sessions.searchLabel")} placeholder={t("sessions.search")}>
        {#snippet hint()}
          <Kbd decorative>{t("focus.modifier.ctrl")}</Kbd>
          <Kbd decorative>K</Kbd>
        {/snippet}
      </SearchField>
      <IconButton glyph={ListFilter} label={t("subagents.filter")} active={runningOnly} onclick={toggleRunning} />
      <IconButton glyph={SquarePen} label={t("newSession.open")} onclick={onnew} />
    </Stack>
    <SectionLabel>
      {#snippet lead()}<Icon glyph={UsersGlyph} size={11} tone="di" />{/snippet}
      {t("subagents.salons")}
    </SectionLabel>
    {#each salons as salon (salon.name)}
      <ListItem active={salon.name === parent && focus === ""} onclick={() => onsalon(salon.name)}>
        <Stack direction="row" align="center" justify="between" gapCss="6px" height={16}>
          <Text size="xs" tone="di" fontSize="11.5px" truncate>{salon.project}</Text>
          <Text size="xs" tone="di" fontSize="11.5px">{t(statusLook[salon.status].label)}</Text>
        </Stack>
        <Text tone="tx" fontSize="13px" lineHeight="19px" truncate>{titleOf(salon)}</Text>
        <Stack direction="row" align="center" justify="between" gapCss="7px" height={17}>
          <Text size="xs" tone="di" fontSize="10.5px" mono truncate>{salon.branch}</Text>
          <Stack direction="row" align="center" gapCss="3px">
            <Icon glyph={Bot} size={12} tone="agent" />
            <Text size="xs" tone="di" fontSize="11px" numeric>{subagentsOf(workspace.sessions, salon.name).length}</Text>
          </Stack>
        </Stack>
      </ListItem>
    {/each}
    <SectionLabel>
      {#snippet lead()}<Icon glyph={GitBranch} size={11} tone="di" />{/snippet}
      {t("lineage.label")}
    </SectionLabel>
    <ListItem active={mode === "lignee"} onclick={() => onlignee(parent, focus)}>
      <Text size="md" truncate>{t("lineage.running", { count: running })}</Text>
    </ListItem>
    <SectionLabel>
      {#snippet lead()}<Icon glyph={Bot} size={11} tone="di" />{/snippet}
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
    </Stack>
  {/snippet}
</Sidebar>
