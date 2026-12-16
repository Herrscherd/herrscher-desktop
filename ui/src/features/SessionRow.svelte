<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  ActiveDot,
  Badge,
  Bot,
  Chip,
  CircleAlert,
  CirclePause,
  CircleQuestionMark,
  Icon,
  IconButton,
  ListItem,
  LoaderCircle,
  Pin,
  PinOff,
  Radio,
  RowWithAction,
  Spacer,
  Stack,
  StatusMark,
  Text,
} from "../lib/ui";
import { activityLabel, activityReading } from "../model/activity";
import { isCapPause } from "../model/cap";
import { formatDollars } from "../model/format";
import { activityInstant, sessionBadge } from "../model/groups";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { Session } from "../model/sessions";
import { subagentsOf } from "../model/subagents";
import { elapsedText as formatElapsed } from "../model/time";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  session: Session;
  sessions: Session[];
  active: boolean;
  busy: boolean;
  pinned: boolean;
  onselect: (name: string) => void;
  ontogglepin: () => void;
}

let { workspace, session, sessions, active, busy, pinned, onselect, ontogglepin }: Props = $props();

const { language, t } = useLocale();
const project = $derived(session.project === "" ? t("session.noProject") : session.project);
const title = $derived(session.task === "" ? session.name : session.task);
const overview = $derived(workspace.overviewOf(session.name));
const badge = $derived(
  sessionBadge(session, { overview: overview?.state ?? null, awaiting: workspace.awaitingApproval(session.name) }),
);
const activityAt = $derived(activityInstant(session, overview ?? null));
const activity = $derived(activityReading(activityAt, workspace.daemonNow));
const elapsedText = $derived.by(() => {
  if (activity.kind !== "elapsed") {
    return activityLabel(activity, language, t);
  }
  return activity.elapsed.unit === "yesterday"
    ? t("row.lastActivityYesterday")
    : t("row.lastActivity", { elapsed: formatElapsed(activity.elapsed, t) });
});
const subagents = $derived(subagentsOf(sessions, session.name).length);
</script>

<RowWithAction revealed={pinned}>
  {#snippet main()}
    <ListItem {active} onclick={() => onselect(session.name)}>
      <Stack direction="row" gap={2} align="center">
        <Badge text={projectMonogram(projectMarkOf(session.project, workspace.projects))} />
        <Text size="xs" tone="di" truncate>{project}</Text>
        <Spacer />
        {#if busy}
          <Icon glyph={LoaderCircle} size={12} tone="info" spin />
        {:else if badge.kind === "awaiting"}
          <Icon glyph={CircleAlert} size={12} tone="warn" />
        {:else if badge.kind === "paused"}
          <Icon glyph={CirclePause} size={12} tone="warn" />
        {:else if badge.kind === "working"}
          <Icon glyph={ActiveDot} size={12} tone="di" />
        {:else if badge.kind === "unknown"}
          <StatusMark
            glyph={CircleQuestionMark}
            tone="mu"
            textTone="mu"
            label={t("status.unknown")}
            compact
          />
        {/if}
        {#if isCapPause(session)}
          <Chip tone="warn" size="xs">{t("cap.badge")}</Chip>
        {:else if elapsedText !== ""}
          <Text size="xs" tone={busy ? "info" : badge.kind === "paused" ? "warn" : "di"} numeric truncate>
            {elapsedText}
          </Text>
        {/if}
      </Stack>
      <Text tone={active ? "fg" : "title"} weight={active ? 500 : 400} truncate>{title}</Text>
      <Stack direction="row" gap={2} align="center">
        {#if session.agent !== ""}
          <Text size="xs" tone="di" truncate>{session.agent}</Text>
        {/if}
        {#if session.usage !== null}
          <Text size="xs" tone="di" numeric>{formatDollars(language, session.usage.cost)}</Text>
        {/if}
        <Spacer />
        {#if subagents > 0}
          <Icon glyph={Bot} size={12} tone="agent" />
          <Text size="xs" tone="agent" numeric>{subagents}</Text>
        {/if}
        {#each session.gateways as gateway (gateway)}
          <Icon glyph={Radio} size={12} tone="di" label={t("gateway.named", { name: gateway })} />
        {/each}
      </Stack>
    </ListItem>
  {/snippet}
  {#snippet action()}
    <IconButton
      glyph={pinned ? PinOff : Pin}
      label={pinned ? t("session.unpin") : t("session.pin")}
      onclick={ontogglepin}
    />
  {/snippet}
</RowWithAction>
