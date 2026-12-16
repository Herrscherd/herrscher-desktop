<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { EmptyState, MessageSquare, Pane, Text } from "../lib/ui";
import { Salon } from "../model/salon.svelte";
import { titleOf } from "../model/sessions";
import { subagentThread } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import SalonFeed from "./SalonFeed.svelte";

interface Props {
  workspace: Workspace;
  parent: string;
}

let { workspace, parent }: Props = $props();
const { t } = useLocale();

const parentSession = $derived(workspace.sessions.find((session) => session.name === parent) ?? null);
const entries = $derived(subagentThread(workspace.sessions, parent, workspace.daemonNow));
const salonAgents = $derived(parentSession === null ? [] : [parentSession, ...entries]);

const salon = untrack(() => new Salon());
$effect(() => {
  salon.sync(salonAgents.map((agent) => agent.name));
});
onDestroy(() => salon.close());
</script>

<Pane label={t("subagents.label")}>
  {#snippet header()}
    {#if parentSession !== null}
      <Text size="md" tone="tx" truncate>{titleOf(parentSession)}</Text>
    {/if}
  {/snippet}
  {#if entries.length === 0}
    <EmptyState glyph={MessageSquare} title={t("subagents.empty")} />
  {:else}
    <SalonFeed {salon} {workspace} agents={salonAgents} />
  {/if}
</Pane>
