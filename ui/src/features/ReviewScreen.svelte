<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { agentDirectory } from "../model/agentDirectory.svelte";
import { loadAgents } from "../model/creation";
import { daemonResource, readAbandonMilliseconds } from "../model/daemonResource.svelte";
import type { ReviewTab } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { loadInbox } from "../model/reviewInbox";
import type { ScreenActions } from "../model/screenActions.svelte";
import type { Workspace } from "../model/workspace.svelte";
import ReviewInbox from "./ReviewInbox.svelte";
import ReviewView from "./ReviewView.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  actions: ScreenActions;
  reviewersPanel: boolean;
  initialTab: ReviewTab;
  list: boolean;
  sidebarOverlay: boolean;
  onhidelist: () => void;
  onconversation: () => void;
  sessions: Snippet;
}

let {
  workspace,
  registry,
  actions,
  reviewersPanel,
  initialTab,
  list,
  sidebarOverlay,
  onhidelist,
  onconversation,
  sessions,
}: Props = $props();

const inboxRefreshMilliseconds = 30_000;
const { language } = useLocale();
const inbox = daemonResource(() => loadInbox(language), {
  online: () => workspace.online && reviewersPanel,
  abandonAfter: readAbandonMilliseconds,
});
const directory = agentDirectory(
  () => loadAgents(language),
  () => workspace.online,
);
const agents = $derived(directory.value ?? []);

$effect(() => inbox.refreshEvery(inboxRefreshMilliseconds));
</script>

{#if !reviewersPanel}
  {@render sessions()}
{:else if list}
  <ReviewInbox {workspace} {registry} {inbox} {agents} overlay={sidebarOverlay} onhide={onhidelist} />
{/if}
<ReviewView
  {workspace}
  {registry}
  {actions}
  {agents}
  {reviewersPanel}
  {initialTab}
  {onconversation}
  onchanged={() => void inbox.reload()}
/>
