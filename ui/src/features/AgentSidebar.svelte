<script lang="ts">
import { useLocale } from "../i18n/context";
import { Folder, Icon, IconButton, SearchField, Sidebar, Stack, Text, UserPlus } from "../lib/ui";
import { activityLabel, agentActivity } from "../model/agentActivity";
import { agentSessions } from "../model/agentProfile";
import type { AgentStudio } from "../model/agentStudio";
import type { AgentOption } from "../model/agents";
import type { DaemonResource } from "../model/daemonResource.svelte";
import type { ScheduleRow } from "../model/schedules";
import type { Session } from "../model/sessions";
import AgentRow from "./AgentRow.svelte";
import DaemonSection from "./DaemonSection.svelte";
import SharedSouls from "./SharedSouls.svelte";
import SidebarHeading from "./SidebarHeading.svelte";

interface Props {
  directory: DaemonResource<AgentOption[]>;
  visible: readonly AgentOption[];
  current: AgentOption | null;
  query: string;
  sessions: Session[];
  schedules: readonly ScheduleRow[];
  studio: AgentStudio;
  online: boolean;
  wide: boolean;
  onpick: (name: string) => void;
  oncreate: () => void;
  onsoul: () => void;
  ontemplate: (template: string) => void;
}

let {
  directory,
  visible,
  current,
  query = $bindable(),
  sessions,
  schedules,
  studio,
  online,
  wide,
  onpick,
  oncreate,
  onsoul,
  ontemplate,
}: Props = $props();

const { t } = useLocale();
const count = $derived(directory.value?.length ?? 0);

function activityOf(agent: AgentOption): string {
  return activityLabel(agentActivity(agent, agentSessions(sessions, agent.name).length, schedules), t);
}
</script>

<Sidebar label={t("agents.listLabel")} {wide} headPadding="0" footPadding="0 var(--space-14)">
  {#snippet header()}
    <Stack direction="column" grow>
      <Stack direction="row" gap={1} align="center" height="var(--size-44)" paddingCss="0 var(--space-8) 0 var(--space-14)">
        <Stack grow>
          <Text as="h2" fontSize="var(--fs-13-5)" lineHeight="var(--lh-19-575)" weight={600} tone="fg">{t("agents.title")}</Text>
        </Stack>
        <IconButton glyph={UserPlus} label={t("agents.create.open")} size="sm" glyphSize={15} onclick={oncreate} />
      </Stack>
      <Stack direction="row" paddingCss="0 var(--space-8) var(--space-6)">
        <SearchField bind:value={query} label={t("agents.searchLabel")} placeholder={t("agents.search")} />
      </Stack>
    </Stack>
  {/snippet}
  {#snippet footer()}
    <Icon glyph={Folder} size={13} tone="di" />
    <Text size="sm" tone="mu">{t("agents.foot")}</Text>
  {/snippet}
  <SidebarHeading title={t("agents.listLabel")} count={directory.value === null ? undefined : String(count)} />
  <DaemonSection
    resource={directory}
    loadingKey="agents.loading"
    offlineKey="agents.offline"
    staleKey="daemon.stale"
    emptyKey="agents.none"
    isEmpty={(items) => items.length === 0}
    lineSize="xs"
    paddingCss="0 var(--space-14)"
  >
    {#snippet content()}
      {#if directory.failure === null && visible.length === 0 && count > 0}
        <Stack paddingCss="0 var(--space-14)"><Text size="xs" tone="di">{t("agents.noMatch")}</Text></Stack>
      {/if}
      {#each visible as agent (agent.name)}
        <AgentRow {agent} activity={activityOf(agent)} active={current?.name === agent.name} onpick={() => onpick(agent.name)} />
      {/each}
    {/snippet}
  </DaemonSection>
  <SharedSouls {studio} {online} {onsoul} {ontemplate} />
</Sidebar>
