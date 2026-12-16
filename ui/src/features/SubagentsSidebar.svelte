<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Indent, IconButton, ListItem, PanelLeft, SearchField, SectionLabel, Sidebar, SquarePen, Stack, Text } from "../lib/ui";
import type { SubagentsMode } from "../model/registry";
import { titleOf } from "../model/sessions";
import { subagentThread, subagentsOf } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import NotificationsDrawer from "./NotificationsDrawer.svelte";
import SubagentLine from "./SubagentLine.svelte";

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
const needle = $derived(query.trim().toLowerCase());

function matches(label: string): boolean {
  return needle === "" || label.toLowerCase().includes(needle);
}

const hostCount = $derived(workspace.hostRows.length);
const salons = $derived(
  workspace.sessions.filter((session) => subagentsOf(workspace.sessions, session.name).length > 0 && matches(titleOf(session))),
);
const allThreads = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const threads = $derived(allThreads.filter((entry) => matches(entry.task === "" ? entry.name : entry.task)));
const running = $derived(allThreads.filter((entry) => entry.status === "running").length);
</script>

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
      <SearchField bind:value={query} label={t("sessions.searchLabel")} placeholder={t("sessions.search")} />
      <IconButton glyph={SquarePen} label={t("newSession.open")} onclick={onnew} />
    </Stack>
    <SectionLabel>{t("subagents.salons")}</SectionLabel>
    {#each salons as salon (salon.name)}
      <ListItem active={salon.name === parent && focus === ""} onclick={() => onsalon(salon.name)}>
        <Text size="md" truncate>{titleOf(salon)}</Text>
      </ListItem>
    {/each}
    <SectionLabel>{t("lineage.label")}</SectionLabel>
    <ListItem active={mode === "lignee"} onclick={() => onlignee(parent, focus)}>
      <Text size="md" truncate>{t("lineage.running", { count: running })}</Text>
    </ListItem>
    <SectionLabel>{t("subagents.threads")}</SectionLabel>
    {#each threads as entry (entry.name)}
      <Indent depth={entry.depth}>
        <ListItem active={entry.name === focus} onclick={() => onfil(parent, entry.name)}>
          <SubagentLine name={entry.name} task={entry.task} status={entry.status} />
        </ListItem>
      </Indent>
    {/each}
  {/snippet}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={2}>
      <Text size="xs" tone="di" numeric>{t(hostCount === 1 ? "subagents.footer.hosts.one" : "subagents.footer.hosts.many", { count: hostCount })}</Text>
    </Stack>
  {/snippet}
</Sidebar>
