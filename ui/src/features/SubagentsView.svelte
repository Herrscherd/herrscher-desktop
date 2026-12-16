<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, EmptyState, Indent, MessageSquare, Pane, Segmented, Spacer, Text } from "../lib/ui";
import { Salon } from "../model/salon.svelte";
import { titleOf } from "../model/sessions";
import { parentChain, subagentThread } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import SalonFeed from "./SalonFeed.svelte";
import SubagentLine from "./SubagentLine.svelte";
import SubagentThread from "./SubagentThread.svelte";

type SubagentsTab = "thread" | "lineage" | "salon";

interface Props {
  workspace: Workspace;
  parent: string;
  onopen: (name: string) => void;
  onback: () => void;
}

let { workspace, parent, onopen, onback }: Props = $props();
const { t } = useLocale();

let tab = $state<SubagentsTab>("thread");
const parentSession = $derived(workspace.sessions.find((session) => session.name === parent) ?? null);
const rootName = $derived(parentChain(workspace.sessions, parent).at(0)?.name ?? parent);
const root = $derived(workspace.sessions.find((session) => session.name === rootName) ?? null);
const entries = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const lineage = $derived(subagentThread(workspace.sessions, rootName, workspace.daemonNow));
const salonAgents = $derived(parentSession === null ? [] : [parentSession, ...entries]);
const tabs = $derived.by((): { value: SubagentsTab; label: string }[] => [
  { value: "thread", label: t("subagents.tabs.thread") },
  { value: "lineage", label: t("subagents.tabs.lineage") },
  { value: "salon", label: t("subagents.tabs.salon") },
]);

const salon = untrack(() => new Salon());
$effect(() => {
  salon.sync(tab === "salon" ? salonAgents.map((agent) => agent.name) : []);
});
onDestroy(() => salon.close());
</script>

<Pane label={t("subagents.label")}>
  {#snippet header()}
    <Button variant="ghost" size="sm" onclick={onback}>{t("subagents.back")}</Button>
    {#if parentSession !== null}
      <Text size="md" tone="tx" truncate>{titleOf(parentSession)}</Text>
    {/if}
    <Spacer />
    <Segmented label={t("subagents.tabs.label")} options={tabs} value={tab} onselect={(value) => (tab = value)} />
  {/snippet}
  {#if tab === "thread"}
    {#if entries.length === 0}
      <EmptyState glyph={MessageSquare} title={t("subagents.empty")} />
    {:else}
      <SubagentThread {entries} {onopen} />
    {/if}
  {:else if tab === "lineage"}
    {#if root === null}
      <EmptyState glyph={MessageSquare} title={t("subagents.empty")} />
    {:else}
      <Card label={t("subagents.tabs.lineage")}>
        <SubagentLine name={root.name} task={root.task} status={root.status} />
        {#each lineage as entry (entry.name)}
          <Indent depth={entry.depth}>
            <SubagentLine name={entry.name} task={entry.task} status={entry.status} />
          </Indent>
        {/each}
      </Card>
    {/if}
  {:else if entries.length === 0}
    <EmptyState glyph={MessageSquare} title={t("subagents.empty")} />
  {:else}
    <SalonFeed {salon} {workspace} agents={salonAgents} />
  {/if}
</Pane>
