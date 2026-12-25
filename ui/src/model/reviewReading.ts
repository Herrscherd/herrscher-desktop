import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { loadCommits, type SessionCommits } from "./commits";
import type { Reading } from "./listing";
import {
  loadApproval,
  loadPullRequestDetails,
  loadPullRequestShow,
  type PullRequest,
  type PullRequestApproval,
  type PullRequestCheck,
  type PullRequestDetails,
  type ReviewedHead,
  reviewedHeadOf,
} from "./pr";
import { loadChanges, type ReviewChanges } from "./review";
import { loadChecks } from "./reviewActions";
import { loadThreads, type ReviewThread } from "./reviewThreads";
import { loadSessionGit, type SessionGit } from "./sessionGit";

export interface Review {
  changes: ReviewChanges;
  threads: ReviewThread[];
  pullRequest: PullRequest | null;
  reviewedHead: ReviewedHead | null;
  details: PullRequestDetails | null;
  approval: PullRequestApproval | null;
  checks: PullRequestCheck[];
  git: SessionGit | null;
  gitFailure: Failure | null;
  commits: SessionCommits | null;
  commitsFailure: Failure | null;
}

export async function readReview(
  target: string,
  deciding: boolean,
  language: Language,
): Promise<Reading<Review>> {
  const [changes, threads, show, git, commits] = await Promise.all([
    loadChanges(target, language),
    loadThreads(target, language),
    loadPullRequestShow(target, language),
    loadSessionGit(target, language),
    loadCommits(target, language),
  ]);
  if (!changes.ok) {
    return { ok: false, failure: changes.failure };
  }
  if (!threads.ok) {
    return { ok: false, failure: threads.failure };
  }
  if (!show.ok) {
    return { ok: false, failure: show.failure };
  }
  const pullRequest = show.value.recorded ? show.value.pullRequest : null;
  const checks =
    pullRequest === null ? { ok: true as const, value: [] } : await loadChecks(target, language);
  if (!checks.ok) {
    return { ok: false, failure: checks.failure };
  }
  const details =
    pullRequest === null
      ? { ok: true as const, value: null }
      : await loadPullRequestDetails(target, language);
  if (!details.ok) {
    return { ok: false, failure: details.failure };
  }
  const approval =
    pullRequest === null || !deciding
      ? { ok: true as const, value: null }
      : await loadApproval(target, language);
  if (!approval.ok) {
    return { ok: false, failure: approval.failure };
  }
  return {
    ok: true,
    value: {
      changes: changes.value,
      threads: threads.value,
      pullRequest,
      reviewedHead:
        pullRequest === null ? null : reviewedHeadOf(changes.value.headSha, pullRequest),
      details: details.value,
      approval: approval.value,
      checks: checks.value,
      git: git.ok ? git.value : null,
      gitFailure: git.ok ? null : git.failure,
      commits: commits.ok ? commits.value : null,
      commitsFailure: commits.ok ? null : commits.failure,
    },
  };
}
