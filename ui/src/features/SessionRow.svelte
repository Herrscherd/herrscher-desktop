<script lang="ts">
import { useLocale } from "../i18n/context";
import { ActiveDot, Badge, Bot, Chip, CirclePause, Icon, ListItem, LoaderCircle, Spacer, Stack, Text } from "../lib/ui";
import { isCapPause } from "../model/cap";
import { initials, type Session, subagentsOf } from "../model/sessions";
import { elapsedSince } from "../model/time";
import { gatewayGlyph } from "./gateway";

interface Props {
  session: Session;
  sessions: Session[];
  now: number;
  active: boolean;
  busy: boolean;
  onselect: (name: string) => void;
}

let { session, sessions, now, active, busy, onselect }: Props = $props();

const { t } = useLocale();
const project = $derived(session.project === "" ? t("session.noProject") : session.project);
const title = $derived(session.task === "" ? session.name : session.task);
const startedAt = $derived(session.usage?.startedAt ?? null);
const elapsedText = $derived.by(() => {
  if (startedAt === null) {
    return "";
  }
  const elapsed = elapsedSince(startedAt, now);
  return elapsed.unit === "yesterday"
    ? t("time.yesterday")
    : t(`time.${elapsed.unit}`, { count: elapsed.count });
});
const subagents = $derived(subagentsOf(sessions, session.name).length);
</script>

<ListItem {active} onclick={() => onselect(session.name)}>
  <Stack direction="row" gap={2} align="center">
    <Badge text={initials(project)} />
    <Text size="xs" tone="di" truncate>{project}</Text>
    <Spacer />
    {#if busy}
      <Icon glyph={LoaderCircle} size={12} tone="info" spin />
    {:else if session.status === "paused"}
      <Icon glyph={CirclePause} size={12} tone="warn" />
    {:else if session.status === "running"}
      <Icon glyph={ActiveDot} size={12} tone="di" />
    {/if}
    {#if isCapPause(session)}
      <Chip tone="warn" size="xs">{t("cap.badge")}</Chip>
    {/if}
    {#if elapsedText !== ""}
      <Text size="xs" tone={busy ? "info" : session.status === "paused" ? "warn" : "di"} numeric>
        {elapsedText}
      </Text>
    {/if}
  </Stack>
  <Text tone={active ? "fg" : "title"} weight={active ? 500 : 400} truncate>{title}</Text>
  <Stack direction="row" gap={2} align="center">
    <Text size="xs" tone="di" mono truncate>{session.worktree}</Text>
    <Spacer />
    {#if subagents > 0}
      <Icon glyph={Bot} size={12} tone="agent" />
      <Text size="xs" tone="agent" numeric>{subagents}</Text>
    {/if}
    {#each session.gateways as gateway (gateway)}
      <Icon glyph={gatewayGlyph(gateway)} size={12} tone="di" />
    {/each}
  </Stack>
</ListItem>
