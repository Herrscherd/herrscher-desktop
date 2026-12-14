<script lang="ts">
import { onMount } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  BrandMark,
  Button,
  Card,
  Chip,
  Copy,
  Field,
  Icon,
  isBrandMarkName,
  ListItem,
  Monogram,
  Notice,
  SectionLabel,
  Separator,
  SidePanel,
  Stack,
  Tabs,
  Text,
  User,
} from "../lib/ui";
import { brandOf } from "../model/agentPresentation";
import {
  type AgentProfile,
  gatewayLabel,
  gatewaysOf,
  loadAgentProfile,
  replyKey,
  type SwitchState,
  switchKeys,
} from "../model/agentProfile";
import { agentInitial } from "../model/agents";
import { loadGatewayKinds, loadSkills } from "../model/creation";
import { overlaysPanel } from "../model/layout";
import type { Listing } from "../model/listing";
import { loadMCPRegistry, type MCPRegistryRow } from "../model/mcp";
import type { Session } from "../model/sessions";
import type { SkillOption } from "../model/skills";
import AgentBots from "./AgentBots.svelte";
import AgentMemory from "./AgentMemory.svelte";
import AgentSkills from "./AgentSkills.svelte";
import AgentTools from "./AgentTools.svelte";
import DuplicateAgent from "./DuplicateAgent.svelte";
import SoulEditor from "./SoulEditor.svelte";

interface Props {
  name: string;
  sessions: Session[];
  taken: string[];
  onopen: (name: string) => void;
  onduplicated: (name: string) => void;
}

type Tab = "profile" | "soul" | "tools" | "skills" | "memory" | "bots" | "sessions";
type Load =
  | { state: "loading" }
  | { state: "ready"; profile: AgentProfile }
  | { state: "failed"; failure: Failure };

let { name, sessions, taken, onopen, onduplicated }: Props = $props();

const { language, t } = useLocale();
let tab = $state<Tab>("profile");
let load = $state<Load>({ state: "loading" });
let revision = $state(0);
let gatewayKinds = $state<string[]>([]);
let registry = $state<Listing<MCPRegistryRow> | null>(null);
let skills = $state<Listing<SkillOption> | null>(null);
let duplicating = $state(false);

const tabs = $derived.by((): { id: Tab; label: string; count?: number }[] => [
  { id: "profile", label: t("agents.tab.profile") },
  { id: "soul", label: t("agents.tab.soul") },
  { id: "tools", label: t("agents.tab.tools"), ...countOf(registry?.ok ? registry.items.length : undefined) },
  { id: "skills", label: t("agents.tab.skills"), ...countOf(skills?.ok ? skills.items.length : undefined) },
  { id: "memory", label: t("agents.tab.memory") },
  { id: "bots", label: t("agents.tab.bots"), count: linkedGateways },
  { id: "sessions", label: t("agents.tab.sessions"), count: sessions.length },
]);

onMount(() => {
  void loadGatewayKinds(language).then((reading) => {
    if (reading.ok) {
      gatewayKinds = reading.value;
    }
  });
  void loadMCPRegistry(language).then((listing) => {
    registry = listing;
  });
  void loadSkills(language).then((listing) => {
    skills = listing;
  });
});

$effect(() => {
  const target = name;
  void revision;
  load = { state: "loading" };
  let stale = false;
  void loadAgentProfile(target, language).then((outcome) => {
    if (!stale) {
      load = outcome.ok
        ? { state: "ready", profile: outcome.profile }
        : { state: "failed", failure: outcome.failure };
    }
  });
  return () => {
    stale = true;
  };
});

const engineMark = $derived(load.state === "ready" ? brandOf(load.profile.backend) : null);
let viewportWidth = $state(window.innerWidth);
const panelBelow = $derived(overlaysPanel(viewportWidth));
const gateways = $derived(load.state === "ready" ? gatewaysOf(load.profile, gatewayKinds) : []);
const linkedGateways = $derived(gateways.filter((gateway) => gateway.linked).length);

function countOf(count: number | undefined): { count?: number } {
  return count === undefined ? {} : { count };
}

function replyLabel(rule: string): string {
  const key = replyKey(rule);
  return key === null ? rule : t(key);
}

function switchLabel(state: SwitchState): string {
  return t(switchKeys[state]);
}

function reload() {
  revision += 1;
}

function closeDuplicate(created: string | null) {
  duplicating = false;
  if (created !== null) {
    onduplicated(created);
  }
}
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<Stack direction={panelBelow ? "column" : "row"} align="stretch" grow scrollY={panelBelow}>
  <Stack direction="column" grow>
    <Stack direction="row" align="center" gap={2} height={44} paddingCss="0 8px 0 16px">
      <Monogram letter={agentInitial(name)} />
      <Text as="h2" size="base" weight={500} tone="fg" wrap="nowrap">{name}</Text>
      <Stack direction="row" align="center" gap={2} grow scrollX>
        {#if load.state === "ready"}
          {#each load.profile.tags as tag (tag)}
            <Chip tone="agent">{tag}</Chip>
          {/each}
        {/if}
      </Stack>
      <Button variant="ghost" size="sm" disabled={load.state !== "ready"} onclick={() => { duplicating = true; }}>
        <Icon glyph={Copy} size={13} />
        {t("agents.duplicate.open")}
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
      scrollable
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
      {:else if load.state === "failed"}
        <Notice
          lead={t(`failure.${load.failure.code}`)}
          detail={load.failure.detail === "" ? t("daemon.noDetail") : load.failure.detail}
        />
      {:else if tab === "profile"}
        <Stack direction="column" gap={4} paddingCss="16px 20px 0" grow>
          <Card flush>
            {#snippet header()}
              <Stack direction="row" align="center" gap={2}>
                <Text tone="mu"><Icon glyph={User} size={14} /></Text>
                {t("agents.section.identity")}
              </Stack>
            {/snippet}
            <Field variant="row" term={t("agents.field.name")}>
              <Text tone="tx">{load.profile.name}</Text>
            </Field>
            <Field variant="row" term={t("agents.field.tags")}>
              <Text tone="tx">{load.profile.tags.length === 0 ? t("agents.notSet") : load.profile.tags.join(", ")}</Text>
            </Field>
            <Field variant="row" term={t("agents.field.backend")}>
              <Text tone="tx">{load.profile.backend === "" ? t("agents.notSet") : load.profile.backend}</Text>
            </Field>
          </Card>
          <Card flush>
            {#snippet header()}
              {t("agents.section.behavior")}
            {/snippet}
            <Field variant="row" term={t("agents.field.reply")}>
              <Text tone="tx">{replyLabel(load.profile.reply)}</Text>
            </Field>
            <Field variant="row" term={t("agents.field.contextDelta")}>
              <Text tone="tx">{switchLabel(load.profile.contextDelta)}</Text>
            </Field>
            <Field variant="row" term={t("agents.field.stablePrefix")}>
              <Text tone="tx">{switchLabel(load.profile.stablePrefix)}</Text>
            </Field>
          </Card>
        </Stack>
      {:else if tab === "bots"}
        <AgentBots profile={load.profile} trigger={replyLabel(load.profile.reply)} {gateways} />
      {:else}
        <SoulEditor name={load.profile.name} soul={load.profile.soul} onsaved={reload} />
      {/if}
    </Tabs>
  </Stack>
  {#if duplicating && load.state === "ready"}
    <DuplicateAgent profile={load.profile} {taken} onclose={closeDuplicate} />
  {/if}
  {#if load.state === "ready"}
    <SidePanel label={t("agents.side.title")} flush stacked={panelBelow}>
      {#snippet header()}
        <Text size="md" weight={500} tone="fg">{t("agents.side.title")}</Text>
      {/snippet}
      <Stack direction="column" gap={0}>
        <Stack direction="column" gap={2} paddingCss="12px 14px">
          <SectionLabel>{t("agents.side.inHerrscher")}</SectionLabel>
          <Stack direction="row" align="center" gap={2} highlight paddingCss="7px 8px">
            <Monogram letter={agentInitial(load.profile.name)} />
            <Stack direction="column" grow>
              <Text tone="fg" size="sm" truncate>{load.profile.name}</Text>
              {#if load.profile.tags.length > 0}
                <Text size="xs" tone="di" truncate>{load.profile.tags.join(", ")}</Text>
              {/if}
            </Stack>
          </Stack>
        </Stack>
        <Separator />
        <Stack direction="column" gap={2} paddingCss="12px 14px">
          <SectionLabel>{t("agents.side.engine")}</SectionLabel>
          <Stack direction="row" gap={2} align="center">
            <Text size="sm" tone="di" width="92px">{t("agents.side.provider")}</Text>
            {#if engineMark !== null}
              <BrandMark mark={engineMark} size={12} decorative />
            {/if}
            <Text size="sm" tone="mu">{load.profile.backend === "" ? t("agents.notSet") : load.profile.backend}</Text>
          </Stack>
        </Stack>
        {#each gateways as gateway (gateway.kind)}
          <Separator />
          <Stack direction="column" gap={2} paddingCss="12px 14px">
            <SectionLabel>
              {#if isBrandMarkName(gateway.kind)}
                <BrandMark mark={gateway.kind} size={12} decorative />
              {/if}
              {t("agents.side.onGateway", { gateway: gatewayLabel(gateway.kind) })}
            </SectionLabel>
            <Text size="sm" tone="mu">
              {gateway.linked ? t("agents.side.botLinked") : t("agents.side.botNone", { name: load.profile.name })}
            </Text>
            {#if gateway.conversations.length > 0}
              <Stack direction="row" gap={1} wrap>
                {#each gateway.conversations as conversation (conversation)}
                  <Chip size="xs">{conversation}</Chip>
                {/each}
              </Stack>
            {/if}
          </Stack>
        {/each}
      </Stack>
    </SidePanel>
  {/if}
</Stack>

