<script lang="ts">
import { useLocale } from "../i18n/context";
import {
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
import { runningForText } from "../model/turnClock";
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
const turnStartedAt = $derived(badge.kind === "working" ? session.turnStartedAt : undefined);
const activity = $derived(
  activityReading(
    turnStartedAt ?? activityInstant(session, workspace.overviewOf(session.name)),
    workspace.daemonNow,
  ),
);
const elapsedText = $derived(activityLabel(activity, language, t));
const restedRecently = $derived(isWithinTheHour(activity));
const elapsedTitle = $derived.by(() => {
  if (turnStartedAt !== undefined) {
    return runningForText({ turnStartedAt }, workspace.daemonNow, t) ?? undefined;
  }
  if (activity.kind !== "elapsed") {
    return undefined;
  }
  return activity.elapsed.unit === "yesterday"
    ? t("row.lastActivityYesterday")
    : t("row.lastActivity", { elapsed: elapsedText });
});
const unshownRequester = $derived(workspace.unshownRequester(session.name, badge.kind));
const requesterText = $derived(
  unshownRequester === null ? undefined : t("row.subagentWaiting", { name: unshownRequester }),
);
const statusTitle = $derived(
  [elapsedTitle, requesterText].filter((part) => part !== undefined).join(", ") || undefined,
);
const restingText = $derived(restedRecently ? elapsedText : (restingLabel ?? elapsedText));
const approvalWait = $derived(badge.kind === "awaiting" ? workspace.approvalWaitMs(session.name) : null);
const ciFailed = $derived(pullRequestMarkOf(session, badge.kind === "awaiting")?.showsCiFailed ?? false);
const capReached = $derived(badge.kind === "paused" && isCapPause(session));
const working = $derived(busy || badge.kind === "working");
const tone = $derived.by(() => {
  if (ciFailed || capReached) {
    return "ci-failed";
  }
  if (badge.kind === "awaiting") {
    return "warn";
  }
  if (working) {
    return "info";
  }
  if (badge.kind === "paused") {
    return "warn";
  }
  return badge.kind === "unknown" || restedRecently ? "mu" : "di";
});
</script>

<Stack direction="row" gapCss="var(--space-4)" align="center" {tone} {fid}>
  {#if ciFailed}
    <Icon glyph={CircleAlert} size={12} strokeWidth={2} label={requesterText} title={requesterText} />
    <Text {size} {tone} truncate title={requesterText}>{t("row.ciFailed")}</Text>
  {:else if badge.kind === "awaiting"}
    <Icon glyph={Shield} size={12} strokeWidth={2} />
    <Text {size} {tone} truncate>
      {approvalWait === null ? t("status.approval") : t("status.approvalWait", { duration: durationText(approvalWait, t) })}
    </Text>
  {:else if working}
    <Icon glyph={CircleDashed} size={12} strokeWidth={2} label={requesterText} title={statusTitle} />
    {#if elapsedText !== ""}
      <Text {size} {tone} truncate title={statusTitle}>{elapsedText}</Text>
    {/if}
  {:else if capReached}
    <Icon glyph={CircleAlert} size={12} strokeWidth={2} label={requesterText} title={statusTitle} />
    <Text {size} {tone} truncate title={statusTitle}>{t("cap.badge")}</Text>
  {:else if badge.kind === "paused"}
    <Icon glyph={CirclePause} size={12} label={requesterText} title={statusTitle} />
    {#if elapsedText !== ""}
      <Text {size} {tone} truncate title={statusTitle}>{elapsedText}</Text>
    {/if}
  {:else if badge.kind === "unknown"}
    <StatusMark glyph={CircleQuestionMark} {tone} textTone={tone} label={t("status.unknown")} compact />
  {:else if restingText !== ""}
    {#if restedRecently}
      <Icon glyph={Clock} size={12} strokeWidth={2} />
    {/if}
    <Text {size} {tone} truncate title={elapsedTitle}>{restingText}</Text>
  {/if}
</Stack>
