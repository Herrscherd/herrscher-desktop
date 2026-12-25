<script lang="ts">
import { joinedClauses, type MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { CircleDot, Icon, MenuCard } from "../lib/ui";
import { type ForgeIssue, issueSession } from "../model/forge";
import { activityInstant, type BadgeKind, sessionBadge } from "../model/groups";
import { itemsOf, type Listing, type ListingState, listingState } from "../model/listing";
import type { Session } from "../model/sessions";
import { sinceText } from "../model/time";
import type { Workspace } from "../model/workspace.svelte";
import StartCard from "./StartCard.svelte";

interface Props {
  listing: Listing<ForgeIssue> | null;
  project: string;
  workspace: Workspace;
  onpick: (issue: ForgeIssue) => void;
}

let { listing, project, workspace, onpick }: Props = $props();

const { t } = useLocale();

const stateKeys: Record<BadgeKind, MessageKey> = {
  idle: "newSession.issueSession.idle",
  awaiting: "newSession.issueSession.awaiting",
  working: "newSession.issueSession.working",
  paused: "newSession.issueSession.paused",
  unknown: "newSession.issueSession.unknown",
  archived: "newSession.issueSession.none",
};

const stateMessages: Record<Exclude<ListingState, "listed">, MessageKey> = {
  loading: "newSession.issuesLoading",
  unavailable: "newSession.issuesUnavailable",
  empty: "newSession.issuesNone",
};
const state = $derived(listingState(listing));

function detailOf(issue: ForgeIssue): string {
  const session = issueSession(issue, project, workspace.sessions);
  return joinedClauses(
    [
      issue.tasks === null
        ? ""
        : t("newSession.issueTasks", { done: issue.tasks.done, total: issue.tasks.total }),
      session === null ? t("newSession.issueSession.none") : sessionText(session),
    ],
    t,
  );
}

function sessionText(session: Session): string {
  const { kind } = sessionBadge(session, workspace.signalsOf(session.name));
  const restedAt = activityInstant(session, workspace.overviewOf(session.name));
  return kind === "idle" && restedAt !== null && workspace.daemonNow !== null
    ? t("newSession.issueSession.idleSince", { since: sinceText(restedAt, workspace.daemonNow, t) })
    : t(stateKeys[kind]);
}
</script>

<MenuCard
  fid="issue-card"
  label={t("newSession.issuesHeading")}
  message={state === "listed" ? null : t(stateMessages[state])}
>
  {#each itemsOf(listing) as issue (issue.number)}
    <StartCard
      fid={`issue-${issue.number}`}
      title={issue.title}
      detail={detailOf(issue)}
      end={`#${issue.number}`}
      onclick={() => onpick(issue)}
    >
      {#snippet mark()}<Icon glyph={CircleDot} size={14} tone="sage" />{/snippet}
    </StartCard>
  {/each}
</MenuCard>
