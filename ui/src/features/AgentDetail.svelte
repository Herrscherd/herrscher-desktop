<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Chip,
  Copy,
  Icon,
  ListItem,
  Monogram,
  Notice,
  SectionLabel,
  Separator,
  SidePanel,
  Stack,
  Tabs,
  Text,
} from "../lib/ui";
import {
  agentHue,
  valuesOf,
} from "../model/agentFields";
import {
  type AgentProfile,
  gatewayLabel,
  gatewaysOf,
  loadAgentProfile,
  replyKey,
} from "../model/agentProfile";
import { type AgentOption, agentInitial } from "../model/agents";
import { loadSkills } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { checkReady, stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { overlaysPanel } from "../model/layout";
import type { Listing, Reading } from "../model/listing";
import { loadMCPRegistry } from "../model/mcp";
import { ProfileDraft } from "../model/profileDraft.svelte";
import type { Session } from "../model/sessions";
import AgentBots from "./AgentBots.svelte";
import AgentEngineCard from "./AgentEngineCard.svelte";
import AgentMemory from "./AgentMemory.svelte";
import AgentProfileTab from "./AgentProfileTab.svelte";
import AgentSkills from "./AgentSkills.svelte";
import AgentTools from "./AgentTools.svelte";
import BrandMark from "./BrandMark.svelte";
import DuplicateAgent from "./DuplicateAgent.svelte";
import SoulEditor from "./SoulEditor.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
  name: string;
  sessions: Session[];
  agents: AgentOption[];
  onopen: (name: string) => void;
  onduplicated: (name: string) => void;
  onnewsession: (name: string) => void;
}

type Tab = "profile" | "soul" | "tools" | "skills" | "memory" | "bots" | "sessions";
type Load =
  | { state: "loading" }
  | { state: "offline" }
  | { state: "ready"; profile: AgentProfile }
  | { state: "failed"; failure: Failure };

let { name, sessions, agents, onopen, onduplicated, onnewsession, health, daemonOnline }: Props = $props();

const taken = $derived(agents.map((agent) => agent.name));

const { language, t } = useLocale();
let tab = $state<Tab>("profile");
let duplicating = $state(false);
const profileDraft = new ProfileDraft();

const profile = daemonResource(
  async () => {
    const outcome = await loadAgentProfile(name, language);
    return outcome.ok ? { ok: true, value: outcome.profile } : outcome;
  },
  { online: () => daemonOnline, key: () => name },
);
const checks = daemonResource(() => health.readGatewayChecks(language), { online: () => daemonOnline });
const registryRead = daemonResource(() => loadMCPRegistry(language).then(readingOfListing), { online: () => daemonOnline });
const skillsRead = daemonResource(() => loadSkills(language).then(readingOfListing), { online: () => daemonOnline });

const gatewayChecks = $derived<GatewayCheck[]>(checks.value ?? []);
const registry = $derived(listingOf(registryRead.reading));
const skills = $derived(listingOf(skillsRead.reading));

$effect(() => {
  profileDraft.follow(name);
});

const load = $derived.by((): Load => {
  if (profile.value !== null) {
    return { state: "ready", profile: profile.value };
  }
  if (!daemonOnline) {
    return { state: "offline" };
  }
  if (profile.failure !== null) {
    return { state: "failed", failure: profile.failure };
  }
  return { state: "loading" };
});

const tabs = $derived.by((): { id: Tab; label: string; count?: number }[] => [
  { id: "profile", label: t("agents.tab.profile") },
  { id: "soul", label: t("agents.tab.soul") },
  { id: "tools", label: t("agents.tab.tools"), ...countOf(registry?.ok ? registry.items.length : undefined) },
  { id: "skills", label: t("agents.tab.skills"), ...countOf(skills?.ok ? skills.items.length : undefined) },
  { id: "memory", label: t("agents.tab.memory") },
  { id: "bots", label: t("agents.tab.bots"), count: linkedGateways },
  { id: "sessions", label: t("agents.tab.sessions"), count: sessions.length },
]);

let viewportWidth = $state(window.innerWidth);
const panelBelow = $derived(overlaysPanel(viewportWidth));
const gatewayStates = $derived(new Map(gatewayChecks.map((check) => [check.name, check.state])));
const gateways = $derived(load.state === "ready" ? gatewaysOf(load.profile, gatewayChecks.map((check) => check.name)) : []);
const linkedGateways = $derived(gateways.filter((gateway) => gateway.linked).length);
const preview = $derived(load.state === "ready" ? profileDraft.valuesOr(valuesOf(load.profile)) : null);
const previewName = $derived(preview?.name ?? "");
const previewDescription = $derived(preview?.description ?? "");
const previewGlyph = $derived.by(() => {
  const avatar = preview?.avatar.trim() ?? "";
  return avatar === "" ? agentInitial(previewName) : avatar;
});

function countOf(count: number | undefined): { count?: number } {
  return count === undefined ? {} : { count };
}

function replyLabel(rule: string): string {
  const key = replyKey(rule);
  return key === null ? rule : t(key);
}

function reload() {
  void profile.reload();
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
    onduplicated(created);
  }
}
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<Stack direction={panelBelow ? "column" : "row"} align="stretch" grow scrollY={panelBelow} gapCss="normal" fid="agent-detail">
  <Stack direction="column" grow>
    <Stack direction="row" align="center" gap={2} wrap height={panelBelow ? undefined : "var(--size-43)"} paddingCss={panelBelow ? "var(--space-8) var(--space-8) var(--space-8) var(--space-16)" : "0 var(--space-8) 0 var(--space-16)"}>
      <Monogram letter={agentInitial(name)} />
      <Text as="h2" size="base" weight={500} tone="fg" wrap="nowrap">{name}</Text>
      <Stack direction="row" align="center" gap={2} grow scrollX basisCss={panelBelow ? "100%" : undefined}>
        {#if load.state === "ready"}
          {#each load.profile.tags as tag (tag)}
            <Chip tone="agent" hue={agentHue(load.profile.color)}>{tag}</Chip>
          {/each}
        {/if}
      </Stack>
      <Button variant="ghost" size="sm" loose disabled={load.state !== "ready"} onclick={() => { duplicating = true; }}>
        <Icon glyph={Copy} size={13} />
        {t("agents.duplicate.open")}
      </Button>
      <Button variant="outline" size="sm" loose disabled={load.state !== "ready"} onclick={() => onnewsession(name)}>
        {t("agents.session.with", { name })}
      </Button>
      <Text size="sm" tone="di" numeric wrap="nowrap">
        {t(sessions.length === 1 ? "agents.sessionCount.one" : "agents.sessionCount.many", { count: sessions.length })}
      </Text>
    </Stack>
    <Separator />
    <Tabs
      id="agent-detail"
      label={t("agents.tabsLabel")}
      variant="underline"
      wrap
      airy
      {tabs}
      active={tab}
      onselect={(next) => {
        tab = next;
      }}
    >
      {#if tab === "sessions"}
        {#if sessions.length === 0}
          <Text tone="di">{t("agents.sessionsEmpty")}</Text>
        {:else}
          <Stack direction="column" gap={1}>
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
        <Text tone="di">{t("agents.loading")}</Text>
      {:else if load.state === "offline"}
        <Text tone="di">{t("agents.offline")}</Text>
      {:else if load.state === "failed"}
        <Notice
          lead={failureLead(load.failure, t)}
          detail={failureDetail(load.failure, t)}
        />
      {:else if tab === "profile"}
        <AgentProfileTab profile={load.profile} others={agents} draft={profileDraft} onsaved={reload} />
      {:else if tab === "bots"}
        <AgentBots reply={replyLabel(load.profile.reply)} {gateways} checks={gatewayChecks} />
      {:else}
        <SoulEditor name={load.profile.name} soul={load.profile.soul} onsaved={reload} />
      {/if}
    </Tabs>
  </Stack>
  {#if duplicating && load.state === "ready"}
    <DuplicateAgent profile={load.profile} {taken} onclose={closeDuplicate} />
  {/if}
  {#if load.state === "ready"}
    <SidePanel label={t("agents.side.title")} flush stacked={panelBelow} height={panelBelow ? undefined : "var(--agent-side-height)"}>
      {#snippet header()}
        <Stack direction="row" align="center" gap={2}>
          <Text size="md" weight={500} tone="fg">{t("agents.side.title")}</Text>
          <Text size="xs" tone="di">{t("agents.side.hint")}</Text>
        </Stack>
      {/snippet}
      <Stack direction="column" gap={0}>
        {#if tab === "soul"}
          <AgentEngineCard profile={load.profile} onsaved={reload} />
          <Separator />
        {/if}
        <Stack direction="column" gap={2} paddingCss="var(--space-12) var(--space-14)">
          <SectionLabel full>{t("agents.side.inHerrscher")}</SectionLabel>
          <Stack direction="row" align="center" gap={2} highlight paddingCss="var(--space-7) var(--space-8)">
            <Monogram letter={previewGlyph} />
            <Stack direction="column" grow>
              <Text tone="fg" size="sm" truncate>{previewName}</Text>
              <Text size="xs" tone="di" truncate>{previewDescription}</Text>
            </Stack>
          </Stack>
          <Stack direction="row" align="center" gap={2} paddingCss="0 var(--space-8)">
            <Monogram letter={previewGlyph} size="xs" />
            <Text size="sm" tone="fg">{previewName}</Text>
            {#each load.profile.tags as tag (tag)}
              <Chip tone="agent" size="xs" hue={agentHue(load.profile.color)}>{tag}</Chip>
            {/each}
            <Text size="xs" tone="di">{t("agents.side.sessionHeader")}</Text>
          </Stack>
        </Stack>
        {#each gateways as gateway (gateway.kind)}
          <Separator />
          <Stack direction="column" gap={2} paddingCss="var(--space-12) var(--space-14)">
            <SectionLabel>
              <BrandMark name={gateway.kind} size="xxs" />
              {t("agents.side.onGateway", { gateway: gatewayTitle(gatewayChecks, gateway.kind, gatewayLabel(gateway.kind)) })}
            </SectionLabel>
            {@const state = gatewayStates.get(gateway.kind)}
            {#if state !== undefined && !checkReady(state)}
              <Text size="xs" tone="di">{t(stateLook(state).key)}</Text>
            {/if}
            {#if gateway.linked}
              <Stack direction="row" align="center" gap={2} paddingCss="var(--space-8) var(--space-10)">
                <Monogram letter={previewGlyph} size="sm" />
                <Stack direction="column" grow>
                  <Text tone="fg" size="sm" truncate>{previewName}</Text>
                  <Text size="xs" tone="di" truncate>{replyLabel(load.profile.reply)}</Text>
                </Stack>
              </Stack>
              {#if gateway.conversations.length > 0}
                <Stack direction="row" gap={1} wrap>
                  {#each gateway.conversations as conversation (conversation)}
                    <Chip size="xs">{conversation}</Chip>
                  {/each}
                </Stack>
              {/if}
            {:else}
              <Stack direction="row" align="center" gap={2}>
                <Text size="sm" tone="di">{t("agents.side.botNone", { name: previewName })}</Text>
                <Button variant="ghost" size="sm" onclick={() => { tab = "bots"; }}>{t("agents.side.link")}</Button>
              </Stack>
            {/if}
          </Stack>
        {/each}
      </Stack>
    </SidePanel>
  {/if}
</Stack>

