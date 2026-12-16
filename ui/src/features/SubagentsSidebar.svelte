<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Bot,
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
        <div class="th-l1">
          <span class="grow trunc">{salon.project}</span>
          <span>{t(statusLook[salon.status].label)}</span>
        </div>
        <div class="th-t trunc">{titleOf(salon)}</div>
        <div class="th-l3">
          <span class="grow trunc mono">{salon.branch}</span>
          <span class="count">
            <Icon glyph={Bot} size={12} tone="agent" />
            {subagentsOf(workspace.sessions, salon.name).length}
          </span>
        </div>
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
        <div class="branch" class:child={row.entry.depth > 0} class:last={row.last}>
          <ListItem active={row.entry.name === focus} onclick={() => onfil(parent, row.entry.name)}>
            <SubagentLine name={row.entry.name} task={row.entry.task} status={row.entry.status} />
          </ListItem>
        </div>
      </Indent>
    {/each}
  {/snippet}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={2}>
      <Text size="xs" tone="di" numeric>{t(hostCount === 1 ? "subagents.footer.hosts.one" : "subagents.footer.hosts.many", { count: hostCount })}</Text>
    </Stack>
  {/snippet}
</Sidebar>

<style>
  .th-l1,
  .th-l3 {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--di);
    min-width: 0;
  }

  .th-l1 {
    height: 16px;
    font-size: 11.5px;
  }

  .th-t {
    font-size: 13px;
    line-height: 19px;
    color: var(--tx);
  }

  .th-l3 {
    height: 17px;
    gap: 7px;
    font-size: 11px;
  }

  .grow {
    flex: 1 1 auto;
    min-width: 0;
  }

  .mono {
    font-family: var(--mono);
    font-size: 10.5px;
  }

  .count {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex: none;
  }

  .trunc {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .branch {
    position: relative;
  }

  .branch.child::before {
    content: "";
    position: absolute;
    left: -13px;
    top: 0;
    bottom: 0;
    border-left: 1.5px solid var(--line3);
  }

  .branch.child.last::before {
    bottom: auto;
    height: 14px;
  }

  .branch.child::after {
    content: "";
    position: absolute;
    left: -13px;
    top: 13px;
    width: 9px;
    border-top: 1.5px solid var(--line3);
  }
</style>
