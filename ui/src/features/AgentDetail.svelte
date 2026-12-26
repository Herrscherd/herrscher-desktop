<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Kbd, ListItem, Separator, Stack, Tabs, Text } from "../lib/ui";
import { type AgentProfile, gatewaysOf, soulHoldersOf } from "../model/agentProfile";
import type { AgentStudio } from "../model/agentStudio";
import type { AgentOption } from "../model/agents";
import type { AgentTab } from "../model/agentTabs";
import type { AgentWorkbench, PendingProfile } from "../model/agentWorkbench.svelte";
import { BotBench } from "../model/botBench.svelte";
import { loadSkills } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import type { GatewayCheck } from "../model/gateways";
import type { HealthSource } from "../model/health.svelte";
import { overlaysPanel } from "../model/layout";
import type { Listing, Reading } from "../model/listing";
import { loadMCPRegistry } from "../model/mcp";
import type { ProfileDraft } from "../model/profileDraft.svelte";
import type { Session } from "../model/sessions";
import AgentBots from "./AgentBots.svelte";
import AgentEngineCard from "./AgentEngineCard.svelte";
import AgentHeader from "./AgentHeader.svelte";
import AgentMemory from "./AgentMemory.svelte";
import AgentPreview from "./AgentPreview.svelte";
import AgentProfileTab from "./AgentProfileTab.svelte";
import AgentSaveBar from "./AgentSaveBar.svelte";
import AgentSkills from "./AgentSkills.svelte";
import AgentTools from "./AgentTools.svelte";
import BotAside from "./BotAside.svelte";
import BotSaveBar from "./BotSaveBar.svelte";
import DuplicateAgent from "./DuplicateAgent.svelte";
import FollowingSouls from "./FollowingSouls.svelte";
import SoulAside from "./SoulAside.svelte";
import SoulEditor from "./SoulEditor.svelte";
import SoulSessions from "./SoulSessions.svelte";
import TabState from "./TabState.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
  agent: AgentOption;
  tab: AgentTab;
  sessions: Session[];
  workbench: AgentWorkbench;
  organisations: readonly string[];
  studio: AgentStudio;
  onopen: (name: string) => void;
  onnewsession: (name: string) => void;
  onback?: (() => void) | undefined;
}

type Load =
  | { state: "loading" }
  | { state: "offline" }
  | { state: "ready"; profile: AgentProfile; pending: PendingProfile; draft: ProfileDraft }
  | { state: "failed"; failure: Failure };

let {
  agent,
  tab = $bindable(),
  sessions,
  workbench,
  organisations,
  studio,
  onopen,
  onnewsession,
  onback = undefined,
  health,
  daemonOnline,
}: Props = $props();

const name = $derived(agent.name);

const agents = $derived(workbench.agents);
const taken = $derived(agents.map((agent) => agent.name));
const profile = $derived(workbench.profile);

const { language, t } = useLocale();
let duplicating = $state(false);
let editingEngine = $state(false);

const sessionCount = $derived(profile.value?.sessionCount ?? sessions.length);
const checks = daemonResource(() => health.readGatewayChecks(language), { online: () => daemonOnline });
const registryRead = daemonResource(() => loadMCPRegistry(language).then(readingOfListing), { online: () => daemonOnline });
const skillsRead = daemonResource(() => loadSkills(language).then(readingOfListing), { online: () => daemonOnline });

const gatewayChecks = $derived<GatewayCheck[]>(checks.value ?? []);
const registry = $derived(listingOf(registryRead.reading));
const skills = $derived(listingOf(skillsRead.reading));

const load = $derived.by((): Load => {
  if (daemonOnline && profile.failure !== null) {
    return { state: "failed", failure: profile.failure };
  }
  const { pending, draft } = workbench;
  if (profile.value !== null && pending !== null && draft !== null) {
    return { state: "ready", profile: profile.value, pending, draft };
  }
  if (!daemonOnline) {
    return { state: "offline" };
  }
  return { state: "loading" };
});

const tabs = $derived.by((): { id: AgentTab; label: string; count?: number }[] => [
  { id: "profile", label: t("agents.tab.profile") },
  { id: "soul", label: t("agents.tab.soul") },
  { id: "tools", label: t("agents.tab.tools"), ...countOf(registry?.ok ? registry.items.length : undefined) },
  { id: "skills", label: t("agents.tab.skills"), ...countOf(skills?.ok ? skills.items.length : undefined) },
  { id: "memory", label: t("agents.tab.memory"), ...countOf(profile.value?.memoryCount ?? undefined) },
  { id: "bots", label: t("agents.tab.bots"), ...countOf(load.state === "ready" ? linkedGateways : undefined) },
  { id: "sessions", label: t("agents.tab.sessions"), count: sessionCount },
]);

let viewportWidth = $state(window.innerWidth);
const panelBelow = $derived(overlaysPanel(viewportWidth));
const gateways = $derived(load.state === "ready" ? gatewaysOf(load.profile, gatewayChecks.map((check) => check.name)) : []);
const bench = new BotBench({
  language,
  online: () => daemonOnline,
  shown: () => tab === "bots",
  studio: () => studio,
  agent: () => name,
  gateways: () => gateways,
});
const linkedGateways = $derived(gateways.filter((gateway) => gateway.linked).length);

function countOf(count: number | undefined): { count?: number } {
  return count === undefined ? {} : { count };
}

const barShown = $derived(
  load.state === "ready" &&
    (tab === "profile" ||
      load.pending.refusal !== null ||
      (load.pending.dirty && load.pending.problem !== null) ||
      load.pending.edits.some((edit) => tab !== "soul" || edit.kind !== "soul")),
);

const save = () => void workbench.save();

async function persist(): Promise<boolean> {
  if (workbench.pending?.dirty) {
    await workbench.save();
  }
  return workbench.pending?.dirty === false;
}

function listingOf<T>(reading: Reading<T[]> | null): Listing<T> | null {
  if (reading === null) {
    return null;
  }
  return reading.ok ? { ok: true, items: reading.value } : reading;
}

function closeDuplicate(created: string | null) {
  duplicating = false;
  if (created !== null) {
    void workbench.show(created);
  }
}
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<Stack direction="column" align="stretch" grow gapCss="normal" scrollY={panelBelow} fid="agent-detail">
  <AgentHeader
    {agent}
    profile={profile.value}
    {sessionCount}
    compact={panelBelow}
    {onback}
    onduplicate={() => { duplicating = true; }}
    onsession={() => onnewsession(name)}
    onengine={() => { editingEngine = true; }}
    onsaved={() => void workbench.refresh()}
    ondeleted={(deleted) => {
      onback?.();
      void workbench.deleted(deleted);
    }}
  />
  <Separator />
  <Tabs
    id="agent-detail"
    label={t("agents.tabsLabel")}
    variant="underline"
    wrap
    airy
    fill={!panelBelow}
    {tabs}
    active={tab}
    onselect={(next) => {
      tab = next;
    }}
  >
    <Stack direction={panelBelow ? "column" : "row"} align="stretch" grow={!panelBelow} gapCss="normal">
      <Stack direction="column" grow>
        <Stack direction="column" grow scrollY={!panelBelow}>
          {#if tab === "sessions"}
            {#if sessions.length === 0}
              <TabState message={t("agents.sessionsEmpty")} />
            {:else}
              <Stack direction="column" gap={1} paddingCss="var(--space-12) var(--space-14)">
                {#each sessions as session (session.name)}
                  <ListItem onclick={() => onopen(session.name)}>
                    <Text tone="fg" size="sm" truncate>{session.name}</Text>
                    {#if session.task !== ""}
                      <Text size="xs" tone="di" truncate>{session.task}</Text>
                    {/if}
                  </ListItem>
                {/each}
              </Stack>
            {/if}
          {:else if tab === "tools"}
            <AgentTools {registry} />
          {:else if tab === "skills"}
            <AgentSkills {skills} />
          {:else if tab === "memory"}
            <AgentMemory />
          {:else if load.state === "loading"}
            <TabState message={t("agents.loading")} />
          {:else if load.state === "offline"}
            <TabState message={t("agents.offline")} />
          {:else if load.state === "failed"}
            <TabState failure={load.failure} onretry={() => void profile.reload()} />
          {:else if tab === "profile"}
            {#key load.draft}
              <AgentProfileTab
                profile={load.profile}
                values={load.pending.values}
                {agents}
                {organisations}
                {studio}
                online={daemonOnline}
                onchange={load.draft.change}
              />
            {/key}
          {:else if tab === "bots"}
            <AgentBots
              {bench}
              name={load.profile.name}
              values={load.pending.values}
              {gateways}
              checks={gatewayChecks}
              {studio}
              online={daemonOnline}
              onchange={load.draft.change}
              onlinked={() => void workbench.refresh()}
            />
          {:else}
            <SoulEditor
              name={load.profile.name}
              saved={load.profile.soul}
              soul={load.pending.values.soul}
              savable={load.pending.dirty && load.pending.problem === null && !load.draft.saving}
              cancellable={load.pending.dirty && !load.draft.saving}
              saving={load.draft.saving}
              savedBelow={barShown}
              compact={panelBelow}
              onchange={(soul) => load.draft.change({ soul })}
              oncancel={load.draft.clear}
              onsave={save}
              {studio}
              online={daemonOnline}
            >
              {#snippet shared()}
                <FollowingSouls {studio} online={daemonOnline} />
              {/snippet}
              {#snippet notice()}
                {#if load.state === "ready"}
                  <SoulSessions
                    name={load.profile.name}
                    sessions={soulHoldersOf(load.profile, sessions)}
                    {studio}
                    online={daemonOnline}
                    {persist}
                    onrelaunched={() => void workbench.refresh()}
                  />
                {/if}
              {/snippet}
            </SoulEditor>
          {/if}
        </Stack>
        {#if load.state === "ready" && barShown}
          <AgentSaveBar pending={load.pending} saving={load.draft.saving} oncancel={load.draft.clear} onsave={save} />
        {/if}
        {#if tab === "bots" && bench.dirty}
          <BotSaveBar {bench} />
        {/if}
      </Stack>
      {#if load.state === "ready" && tab === "soul"}
        <SoulAside
          profile={load.profile}
          values={load.pending.values}
          {gateways}
          checks={gatewayChecks}
          {studio}
          {health}
          online={daemonOnline}
          stacked={panelBelow}
          onlink={() => { tab = "bots"; }}
          onchange={load.draft.change}
        />
      {:else if load.state === "ready" && tab === "bots"}
        <BotAside
          {bench}
          name={load.profile.name}
          reply={load.pending.values.reply}
          checks={gatewayChecks}
          {studio}
          stacked={panelBelow}
        />
      {:else if load.state === "ready"}
        <AgentPreview
          profile={load.profile}
          values={load.pending.values}
          {gateways}
          checks={gatewayChecks}
          {studio}
          stacked={panelBelow}
          onlink={() => { tab = "bots"; }}
          onchange={load.draft.change}
        />
      {/if}
    </Stack>
  </Tabs>
</Stack>
{#if duplicating && load.state === "ready"}
  <DuplicateAgent profile={load.profile} {taken} onclose={closeDuplicate} />
{/if}
{#if editingEngine && load.state === "ready"}
  <Dialog compact title={t("agents.engine.edit", { name: load.profile.name })} closeLabel={t("agents.create.close")} onclose={() => { editingEngine = false; }}>
    {#snippet hints()}
      <Kbd>{t("keys.escape")}</Kbd>
    {/snippet}
    <AgentEngineCard profile={load.profile} values={load.pending.values} onchange={load.draft.change} />
    {#snippet footer()}
      <Text size="xs" tone="di" grow>{t("agents.engine.pendingHint")}</Text>
      <Button variant="primary" size="sm" loose onclick={() => { editingEngine = false; }}>{t("agents.engine.done")}</Button>
    {/snippet}
  </Dialog>
{/if}
