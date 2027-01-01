<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, EmptyState, Pane, Stack, UserPlus } from "../lib/ui";
import { agentSessions } from "../model/agentProfile";
import type { AgentTab } from "../model/agentTabs";
import { AgentWorkbench } from "../model/agentWorkbench.svelte";
import { AvatarImages, provideAvatarImages } from "../model/avatarImages.svelte";
import { daemonStudio } from "../model/daemonStudio.svelte";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { fitsSingleColumn } from "../model/layout";
import type { Workspace } from "../model/workspace.svelte";
import AgentDetail from "./AgentDetail.svelte";
import AgentSidebar from "./AgentSidebar.svelte";
import NewAgent from "./NewAgent.svelte";

interface Props {
  workspace: Workspace;
  opened?: string | null;
  openedTab?: AgentTab;
  onopen: (name: string) => void;
  onnewsession: (name: string) => void;
}

let { workspace, opened = null, openedTab = "profile", onopen, onnewsession }: Props = $props();

const { language, t } = useLocale();
const overlay = fixtureOverlay();
let tab = $state<AgentTab>(untrack(() => overlay?.agentTab ?? openedTab));
let creation = $state<{ template: string | null } | null>(overlay?.newAgent === undefined ? null : { template: null });

let viewportWidth = $state(window.innerWidth);
let reading = $state(untrack(() => (overlay?.agent ?? opened) !== null));

const drafts = untrack(() => workspace.agentDrafts);
if (overlay?.agent !== undefined && overlay.agentDraft !== undefined) {
  drafts.of(overlay.agent).change(overlay.agentDraft);
}
const workbench = new AgentWorkbench({
  language,
  online: () => workspace.online,
  drafts,
  opened: untrack(() => overlay?.agent ?? opened),
});
const daemon = daemonStudio(language, () => workspace.online);
const studio = $derived(daemon.current);
const current = $derived(workbench.current);
const singleColumn = $derived(fitsSingleColumn(viewportWidth));
const detailShown = $derived(current !== null && (reading || !singleColumn));

provideAvatarImages(new AvatarImages(language, () => studio));

function read(name: string) {
  workbench.pick(name);
  reading = true;
}

function closeCreation(created: string | null) {
  creation = null;
  if (created !== null) {
    reading = true;
    void workbench.show(created);
  }
}
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<Pane label={t("agents.label")}>
  <Stack direction="row" align="stretch" grow>
    {#if !(singleColumn && detailShown)}
    <AgentSidebar
      directory={workbench.directory}
      visible={workbench.visible}
      {current}
      bind:query={workbench.query}
      sessions={workspace.sessions}
      schedules={workspace.schedules}
      {studio}
      online={workspace.online}
      wide={singleColumn}
      onpick={read}
      oncreate={() => { creation = { template: null }; }}
      onsoul={() => { tab = "soul"; reading = true; }}
      ontemplate={(template) => { creation = { template }; }}
    />
    {/if}
    {#if current !== null && detailShown}
      <AgentDetail
        agent={current}
        bind:tab
        onback={singleColumn ? () => { reading = false; } : undefined}
        sessions={agentSessions(workspace.sessions, current.name)}
        {workbench}
        organisations={workspace.person?.organisations ?? []}
        {studio}
        {onopen}
        {onnewsession}
        health={workspace.health}
        daemonOnline={workspace.online}
      />
    {:else if workbench.directory.value?.length === 0 && !singleColumn}
      <Stack direction="column" align="center" justify="center" grow>
        <EmptyState glyph={UserPlus} title={t("agents.none")}>
          {#snippet actions()}
            <Button variant="primary" onclick={() => { creation = { template: null }; }}>{t("agents.create.open")}</Button>
          {/snippet}
        </EmptyState>
      </Stack>
    {/if}
  </Stack>
  {#if creation !== null}
    <NewAgent agents={workbench.agents} {studio} online={workspace.online} startingTemplate={creation.template} onclose={closeCreation} health={workspace.health} />
  {/if}
</Pane>
