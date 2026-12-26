<script lang="ts">
import { useLocale } from "../i18n/context";
import { ArrowLeft, Button, Chip, Copy, Icon, IconButton, MessageSquarePlus, Stack, Text } from "../lib/ui";
import type { AgentProfile } from "../model/agentProfile";
import type { AgentOption } from "../model/agents";
import { shortDate } from "../model/time";
import AgentMenu from "./AgentMenu.svelte";
import AgentMonogram from "./AgentMonogram.svelte";

interface Props {
  agent: AgentOption;
  profile: AgentProfile | null;
  sessionCount: number;
  compact: boolean;
  onback?: (() => void) | undefined;
  onduplicate: () => void;
  onsession: () => void;
  onengine: () => void;
  onsaved: () => void;
  ondeleted: (name: string) => void;
}

let { agent, profile, sessionCount, compact, onback = undefined, onduplicate, onsession, onengine, onsaved, ondeleted }: Props = $props();

const { language, t } = useLocale();
const name = $derived(agent.name);
const created = $derived(shortDate(profile?.createdAt ?? "", language));
const sessions = $derived(
  profile === null
    ? null
    : t(sessionCount === 1 ? "agents.sessionCount.one" : "agents.sessionCount.many", { count: sessionCount }),
);
const origin = $derived(
  created !== null && sessions !== null
    ? t("agents.header.createdWith", { date: created, sessions })
    : created !== null
      ? t("agents.header.created", { date: created })
      : sessions,
);
</script>

<Stack direction="row" align="center" gap={2} wrap={compact} height={compact ? undefined : "var(--size-43)"} paddingCss={compact ? "var(--space-8) var(--space-8) var(--space-8) var(--space-16)" : "0 var(--space-8) 0 var(--space-16)"}>
  {#if onback !== undefined}
    <IconButton glyph={ArrowLeft} label={t("agents.back")} size="sm" glyphSize={15} onclick={onback} />
  {/if}
  <AgentMonogram {name} color={agent.color} avatar={agent.avatar} frame={agent.avatarFrame} size={22} />
  <Text as="h2" size="base" weight={500} tone="fg" wrap="nowrap">{name}</Text>
  <Stack direction="row" align="center" gap={2} grow scrollX basisCss={compact ? "100%" : undefined}>
    {#each profile?.tags ?? [] as tag (tag)}
      <Chip tone="agent">{tag}</Chip>
    {/each}
    {#if origin !== null}
      <Text size="sm" tone="di" wrap="nowrap">{origin}</Text>
    {/if}
  </Stack>
  <Button variant="ghost" size="sm" loose disabled={profile === null} onclick={onduplicate}>
    <Icon glyph={Copy} size={13} />
    {t("agents.duplicate.open")}
  </Button>
  <Button variant="outline" size="sm" loose disabled={profile === null} onclick={onsession}>
    <Icon glyph={MessageSquarePlus} size={13} />
    {t("agents.session.with", { name })}
  </Button>
  {#if profile !== null}
    <AgentMenu {name} isDefault={profile.isDefault} {onengine} {onsaved} {ondeleted} />
  {/if}
</Stack>
