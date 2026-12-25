<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Badge,
  Bot,
  Chip,
  CircleAlert,
  CircleDashed,
  CircleDot,
  CirclePause,
  CircleQuestionMark,
  GitPullRequest,
  Icon,
  IconButton,
  Laptop,
  ListItem,
  Pin,
  PinOff,
  RowWithAction,
  Server,
  Shield,
  Spacer,
  Stack,
  StatusMark,
  SvgMark,
  Text,
} from "../lib/ui";
import { activityLabel, activityReading } from "../model/activity";
import { isCapPause } from "../model/cap";
import { activityInstant, sessionBadge } from "../model/groups";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { Registry } from "../model/registry.svelte";
import { pullRequestMarkOf, type Session, titleOf } from "../model/sessions";
import { isLive, threadRows } from "../model/threads";
import { durationText } from "../model/time";
import type { Workspace } from "../model/workspace.svelte";
import GatewayMark from "./GatewayMark.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  session: Session;
  sessions: Session[];
  active: boolean;
  busy: boolean;
  pinned: boolean;
  onselect: (name: string) => void;
  ontogglepin: () => void;
}

let { workspace, registry, session, sessions, active, busy, pinned, onselect, ontogglepin }: Props = $props();

const { language, t } = useLocale();
const project = $derived(session.project === "" ? t("session.noProject") : session.project);
const title = $derived(titleOf(session));
const overview = $derived(workspace.overviewOf(session.name));
const badge = $derived(
  sessionBadge(session, workspace.signalsOf(session.name)),
);
const activityAt = $derived(activityInstant(session, overview ?? null));
const activity = $derived(activityReading(activityAt, workspace.daemonNow));
const elapsedText = $derived(activityLabel(activity, language, t));
const elapsedTitle = $derived.by(() => {
  if (activity.kind !== "elapsed") {
    return undefined;
  }
  return activity.elapsed.unit === "yesterday"
    ? t("row.lastActivityYesterday")
    : t("row.lastActivity", { elapsed: elapsedText });
});
const approvalWait = $derived(badge.kind === "awaiting" ? workspace.approvalWaitMs(session.name) : null);
const working = $derived(busy || badge.kind === "working");
const subagents = $derived(
  threadRows(sessions, session.name, (name) => workspace.signalsOf(name)).filter((row) => isLive(row.state)).length,
);
const hostLabel = $derived(session.host === "" ? t("fleet.host.local") : session.host);
const pullRequest = $derived(pullRequestMarkOf(session, badge.kind === "awaiting"));
const agentMark = $derived(registry.brandMark(session.agent));
const fid = (part: string) => `session-row-${session.name}-${part}`;
</script>

<RowWithAction overlay>
  {#snippet main()}
    <ListItem {active} onclick={() => onselect(session.name)}>
      <Stack direction="row" gapCss="var(--space-6)" align="center" height="var(--size-16)">
        <Badge text={projectMonogram(projectMarkOf(session.project, workspace.projects))} />
        <Text size="caption" tone="di" truncate>{project}</Text>
        <Spacer />
        {#if pullRequest?.showsCiFailed}
          <Stack direction="row" gapCss="var(--space-4)" align="center">
            <Icon glyph={CircleAlert} size={12} strokeWidth={2} tone="ci-failed" />
            <Text size="caption" tone="ci-failed" truncate>{t("row.ciFailed")}</Text>
          </Stack>
        {:else if badge.kind === "awaiting"}
          <Icon glyph={Shield} size={12} strokeWidth={2} tone="warn" />
          <Text size="caption" tone="warn" numeric truncate>
            {approvalWait === null ? t("status.approval") : t("status.approvalWait", { duration: durationText(approvalWait, t) })}
          </Text>
        {:else if working}
          <Icon glyph={CircleDashed} size={12} strokeWidth={2} tone="info" />
          {#if elapsedText !== ""}
            <Text size="caption" tone="info" numeric truncate title={elapsedTitle}>{elapsedText}</Text>
          {/if}
        {:else if badge.kind === "paused"}
          <Icon glyph={CirclePause} size={12} tone="warn" />
          {#if isCapPause(session)}
            <Chip tone="warn" size="xs">{t("cap.badge")}</Chip>
          {:else if elapsedText !== ""}
            <Text size="caption" tone="warn" numeric truncate title={elapsedTitle}>{elapsedText}</Text>
          {/if}
        {:else if badge.kind === "unknown"}
          <StatusMark
            glyph={CircleQuestionMark}
            tone="mu"
            textTone="mu"
            label={t("status.unknown")}
            compact
          />
        {:else if elapsedText !== ""}
          <Text size="caption" tone="di" numeric truncate title={elapsedTitle}>{elapsedText}</Text>
        {/if}
      </Stack>
      <Text tone={active ? "title-active" : "title"} weight={active ? 500 : 400} lineHeight="var(--lh-19)" truncate>{title}</Text>
      <Stack direction="row" gapCss="var(--space-7)" align="center" height="var(--size-17)">
        {#if session.branch !== ""}
          <Stack grow basisCss="0" minWidthCss="0">
            <Text fid={fid("branch")} tone="di" fontSize="var(--fs-10-5)" mono truncate width="100%" minWidth="0">{session.branch}</Text>
          </Stack>
        {:else}
          <Spacer />
        {/if}
        {#if subagents > 0}
          <Stack fid={fid("agents")} direction="row" minWidthCss="max-content" gapCss="var(--space-3)" align="center">
            <Icon glyph={Bot} size={12} tone="agent" />
            <Text size="xs" tone="agent" numeric>{subagents}</Text>
          </Stack>
        {/if}
        {#if pullRequest?.number}
          <Stack fid={fid("pr")} direction="row" minWidthCss="max-content" gapCss="var(--space-3)" align="center">
            <Icon glyph={GitPullRequest} size={12} tone={pullRequest.tone} />
            <Text size="xs" tone="di" numeric>{pullRequest.number}</Text>
          </Stack>
        {/if}
        {#if session.issue !== null}
          <Stack fid={fid("issue")} direction="row" minWidthCss="max-content" gapCss="var(--space-3)" align="center">
            <Icon glyph={CircleDot} size={12} tone="sage" />
            <Text size="xs" tone="di" numeric>#{session.issue.number}</Text>
          </Stack>
        {/if}
        {#each session.gateways as gateway (gateway)}
          <GatewayMark svg={registry.brandMark(gateway)} size={11} tone="di" label={t("gateway.named", { name: gateway })} />
        {/each}
        <Stack fid={fid("host")} direction="row" minWidthCss="max-content" align="center">
          <Icon glyph={session.host === "" ? Laptop : Server} size={12} tone="di" label={hostLabel} title={hostLabel} />
        </Stack>
        {#if agentMark !== null}
          <SvgMark svg={agentMark} size={11} label={session.agent} />
        {/if}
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
