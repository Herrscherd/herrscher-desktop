<script lang="ts">
import { useLocale } from "../i18n/context";
import { Indent, ListItem, SectionLabel, Sidebar, Stack, Text } from "../lib/ui";
import { formatDollars } from "../model/format";
import { titleOf } from "../model/sessions";
import type { SubagentsMode } from "../model/registry";
import { subagentThread, subagentsOf } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import SubagentLine from "./SubagentLine.svelte";

interface Props {
  workspace: Workspace;
  parent: string;
  focus: string;
  onsalon: (parent: string) => void;
  onfil: (parent: string, focus: string) => void;
  mode: SubagentsMode;
  onlignee: (parent: string, focus: string) => void;
}

let { workspace, parent, focus, mode, onsalon, onfil, onlignee }: Props = $props();
const { t, language } = useLocale();

const hostCount = $derived(workspace.hostRows.length);
const dailyCost = $derived(workspace.dailySpend?.cost ?? null);
const salons = $derived(workspace.sessions.filter((session) => subagentsOf(workspace.sessions, session.name).length > 0));
const threads = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const running = $derived(threads.filter((entry) => entry.status === "running").length);
</script>

<Sidebar label={t("subagents.label")} fid="sous-agents-sidebar">
  {#snippet header()}
    <Text size="md" tone="tx">{t("subagents.label")}</Text>
  {/snippet}
  {#snippet children()}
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
      {#if dailyCost !== null}
        <Text size="xs" tone="di" numeric>{t("subagents.footer.spend", { amount: formatDollars(language, dailyCost) })}</Text>
      {/if}
    </Stack>
  {/snippet}
</Sidebar>
