<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Chip,
  CircleAlert,
  CircleDashed,
  CirclePause,
  CircleQuestionMark,
  Clock,
  Icon,
  Shield,
  Stack,
  StatusMark,
  Text,
} from "../lib/ui";
import { activityLabel, activityReading, isWithinTheHour } from "../model/activity";
import { isCapPause } from "../model/cap";
import { activityInstant, sessionBadge } from "../model/groups";
import { pullRequestMarkOf, type Session } from "../model/sessions";
import { durationText } from "../model/time";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  session: Session;
  busy?: boolean;
  size?: "caption" | "md";
  restingLabel?: string | undefined;
  fid?: string | undefined;
}

let { workspace, session, busy = false, size = "caption", restingLabel = undefined, fid = undefined }: Props = $props();

const { language, t } = useLocale();
const badge = $derived(sessionBadge(session, workspace.signalsOf(session.name)));
const activity = $derived(
  activityReading(activityInstant(session, workspace.overviewOf(session.name)), workspace.daemonNow),
);
const elapsedText = $derived(activityLabel(activity, language, t));
const restedRecently = $derived(isWithinTheHour(activity));
const elapsedTitle = $derived.by(() => {
  if (activity.kind !== "elapsed") {
    return undefined;
  }
  return activity.elapsed.unit === "yesterday"
    ? t("row.lastActivityYesterday")
    : t("row.lastActivity", { elapsed: elapsedText });
});
const restingText = $derived(restedRecently ? elapsedText : (restingLabel ?? elapsedText));
const approvalWait = $derived(badge.kind === "awaiting" ? workspace.approvalWaitMs(session.name) : null);
const ciFailed = $derived(pullRequestMarkOf(session, badge.kind === "awaiting")?.showsCiFailed ?? false);
</script>

<Stack direction="row" gapCss="var(--space-4)" align="center" {fid}>
  {#if ciFailed}
    <Icon glyph={CircleAlert} size={12} strokeWidth={2} tone="ci-failed" />
    <Text {size} tone="ci-failed" truncate>{t("row.ciFailed")}</Text>
  {:else if badge.kind === "awaiting"}
    <Icon glyph={Shield} size={12} strokeWidth={2} tone="warn" />
    <Text {size} tone="warn" truncate>
      {approvalWait === null ? t("status.approval") : t("status.approvalWait", { duration: durationText(approvalWait, t) })}
    </Text>
  {:else if busy || badge.kind === "working"}
    <Icon glyph={CircleDashed} size={12} strokeWidth={2} tone="info" />
    {#if elapsedText !== ""}
      <Text {size} tone="info" truncate title={elapsedTitle}>{elapsedText}</Text>
    {/if}
  {:else if badge.kind === "paused"}
    <Icon glyph={CirclePause} size={12} tone="warn" />
    {#if isCapPause(session)}
      <Chip tone="warn" size="xs">{t("cap.badge")}</Chip>
    {:else if elapsedText !== ""}
      <Text {size} tone="warn" truncate title={elapsedTitle}>{elapsedText}</Text>
    {/if}
  {:else if badge.kind === "unknown"}
    <StatusMark glyph={CircleQuestionMark} tone="mu" textTone="mu" label={t("status.unknown")} compact />
  {:else if restingText !== ""}
    {#if restedRecently}
      <Icon glyph={Clock} size={12} strokeWidth={2} tone="mu" />
    {/if}
    <Text {size} tone={restedRecently ? "mu" : "di"} truncate title={elapsedTitle}>{restingText}</Text>
  {/if}
</Stack>
