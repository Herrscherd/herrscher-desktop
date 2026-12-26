<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Pane, Stack } from "../lib/ui";
import { agentSessions } from "../model/agentProfile";
import type { AgentTab } from "../model/agentTabs";
import { AgentWorkbench } from "../model/agentWorkbench.svelte";
import { AvatarImages, provideAvatarImages } from "../model/avatarImages.svelte";
import { daemonStudio } from "../model/daemonStudio.svelte";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { Workspace } from "../model/workspace.svelte";
import AgentDetail from "./AgentDetail.svelte";
import AgentSidebar from "./AgentSidebar.svelte";
import NewAgent from "./NewAgent.svelte";

interface Props {
  workspace: Workspace;
  onopen: (name: string) => void;
  onnewsession: (name: string) => void;
}

let { workspace, onopen, onnewsession }: Props = $props();

const { language, t } = useLocale();
const overlay = fixtureOverlay();
let tab = $state<AgentTab>(overlay?.agentTab ?? "profile");
let creation = $state<{ template: string | null } | null>(overlay?.newAgent === undefined ? null : { template: null });

const drafts = untrack(() => workspace.agentDrafts);
if (overlay?.agent !== undefined && overlay.agentDraft !== undefined) {
  drafts.of(overlay.agent).change(overlay.agentDraft);
}
const workbench = new AgentWorkbench({
  language,
  online: () => workspace.online,
  drafts,
  opened: overlay?.agent ?? null,
});
const daemon = daemonStudio(language, () => workspace.online);
const studio = $derived(daemon.current);
const current = $derived(workbench.current);

provideAvatarImages(new AvatarImages(language, () => studio));

function closeCreation(created: string | null) {
  creation = null;
  if (created !== null) {
    void workbench.show(created);
  }
}
</script>

<Pane label={t("agents.label")}>
  <Stack direction="row" align="stretch" grow>
    <AgentSidebar
      directory={workbench.directory}
      visible={workbench.visible}
      {current}
      bind:query={workbench.query}
      sessions={workspace.sessions}
      schedules={workspace.schedules}
      {studio}
      online={workspace.online}
      onpick={(name) => workbench.pick(name)}
      oncreate={() => { creation = { template: null }; }}
      onsoul={() => { tab = "soul"; }}
      ontemplate={(template) => { creation = { template }; }}
    />
    {#if current !== null}
      <AgentDetail
        agent={current}
        bind:tab
        sessions={agentSessions(workspace.sessions, current.name)}
        {workbench}
        organisations={workspace.person?.organisations ?? []}
        {studio}
        {onopen}
        {onnewsession}
        health={workspace.health}
        daemonOnline={workspace.online}
      />
    {/if}
  </Stack>
  {#if creation !== null}
    <NewAgent agents={workbench.agents} {studio} online={workspace.online} startingTemplate={creation.template} onclose={closeCreation} health={workspace.health} />
  {/if}
</Pane>
