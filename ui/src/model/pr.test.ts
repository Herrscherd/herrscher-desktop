import { describe, expect, it } from "vitest";
import {
  checkConclusions,
  checkStatuses,
  checksTone,
  knownValue,
  mergeLockOf,
  mergeStepOf,
  ownReviewOf,
  type PullRequest,
  type PullRequestApproval,
  parseApproval,
  parseChecks,
  parsePullRequestDetails,
  parsePullRequestShow,
  pullRequestWatchTarget,
  type ReviewedHead,
  reviewedHeadOf,
} from "./pr";

const status = {
  number: 286,
  title: "Rapprocher le shell",
  url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
  state: "open",
  draft: true,
  head: "feat/main-shell",
  base: "master",
  headSha: "2476632aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  unrecorded: false,
};

const recorded = {
  recorded: true,
  number: 286,
  url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
  state: "open",
  draft: true,
  merge: "clean",
  checks: "passed",
  headSha: "2476632aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  revision: "r1",
  latestReview: "approved",
};

describe("parseApproval", () => {
  const approvalWith = (...reviewers: unknown[]) =>
    parseApproval(JSON.stringify({ known: true, reviewers }));

  it("holds an approval only while it covers the current head", () => {
    expect(approvalWith({ account: "lea", state: "approved", stale: false })?.approved).toBe(true);
    expect(approvalWith({ account: "lea", state: "approved", stale: true })?.approved).toBe(false);
  });

  it("does not hold an approval against someone who asks for changes", () => {
    const reviewers = [
      { account: "lea", state: "approved", stale: false },
      { account: "max", state: "changes_requested", stale: false },
    ];
    expect(approvalWith(...reviewers)?.approved).toBe(false);
  });

  it("keeps reviewers the forge could not list unknown and unapproved", () => {
    expect(parseApproval('{"known":false}')).toEqual({
      known: false,
      approved: false,
      approvedBySelf: false,
    });
  });

  it("reads my own approval from the reviewer the daemon marks as me, never from the others", () => {
    const approvedBySelf = (...reviewers: unknown[]) => approvalWith(...reviewers)?.approvedBySelf;
    const lea = { account: "lea", state: "approved", stale: false };
    expect(approvedBySelf(lea)).toBe(false);
    expect(approvedBySelf(lea, { ...lea, account: "moi", self: true })).toBe(true);
    expect(approvedBySelf(lea, { ...lea, self: true, stale: true })).toBe(false);
    expect(approvedBySelf(lea, { ...lea, self: true, state: "commented" })).toBe(false);
  });
});

const ready: PullRequest = {
  number: 286,
  url: "",
  state: "open",
  draft: false,
  merge: "clean",
  checks: "passed",
  headSha: "2476632",
  approvalMerges: false,
  review: null,
};
const awaited: PullRequestApproval = { known: true, approved: false, approvedBySelf: false };
const approved: PullRequestApproval = { ...awaited, approved: true };

describe("mergeLockOf", () => {
  it("garde la fusion fermée tant que l'accord connu manque, même si tout est vert", () => {
    expect(mergeLockOf(ready, awaited)).toBe("approval");
    expect(mergeLockOf(ready, approved)).toBeNull();
  });

  it("garde la fusion fermée quand la forge ne dit pas qui a approuvé", () => {
    expect(mergeLockOf(ready, { ...awaited, known: false })).toBe("approvalUnknown");
    expect(mergeLockOf(ready, null)).toBe("approvalUnknown");
  });

  it("nomme ce qui retient encore la fusion une fois l'accord donné", () => {
    expect(mergeLockOf({ ...ready, checks: "pending" }, approved)).toBe("checks");
    expect(mergeLockOf({ ...ready, checks: "unknown" }, approved)).toBe("checks");
    expect(mergeLockOf({ ...ready, merge: "blocked" }, approved)).toBe("branch");
  });

  it("n'attend pas de checks d'une demande qui n'en a aucun", () => {
    expect(mergeLockOf({ ...ready, checks: "none" }, approved)).toBeNull();
  });
});

describe("reviewedHeadOf", () => {
  it("rend la tête du diff quand la pull request est au même commit", () => {
    expect(reviewedHeadOf(ready.headSha, ready)).toEqual({ kind: "shown", sha: ready.headSha });
  });

  it("verrouille quand la pull request a avancé sans le diff", () => {
    expect(reviewedHeadOf("9e9c77d", ready)).toEqual({ kind: "locked", lock: "headMoved" });
  });

  it("verrouille quand le démon ne nomme pas l'une des deux têtes", () => {
    const unknown = { kind: "locked", lock: "headUnknown" };
    expect(reviewedHeadOf("", ready)).toEqual(unknown);
    expect(reviewedHeadOf(ready.headSha, { ...ready, headSha: "" })).toEqual(unknown);
    expect(reviewedHeadOf("", { ...ready, headSha: "" })).toEqual(unknown);
  });
});

describe("mergeStepOf", () => {
  const shown: ReviewedHead = { kind: "shown", sha: ready.headSha };

  it("demande une confirmation, qui ne vaut que pour la tête confirmée", () => {
    expect(mergeStepOf(ready, approved, shown, null)).toEqual({ kind: "ask", head: shown.sha });
    expect(mergeStepOf(ready, approved, shown, shown.sha)).toEqual({
      kind: "confirm",
      head: shown.sha,
    });
    expect(mergeStepOf(ready, approved, { kind: "shown", sha: "9e9c77d" }, shown.sha).kind).toBe(
      "ask",
    );
  });

  it("reste fermée tant que le diff affiché n'est pas celui de la pull request", () => {
    const locked: ReviewedHead = { kind: "locked", lock: "headMoved" };
    expect(mergeStepOf(ready, approved, locked, ready.headSha)).toEqual(locked);
  });

  it("referme la fusion déjà confirmée dès qu'un verrou revient", () => {
    const pending: PullRequest = { ...ready, checks: "pending" };
    expect(mergeStepOf(pending, approved, shown, ready.headSha)).toEqual({
      kind: "locked",
      lock: "checks",
    });
  });
});

describe("ownReviewOf", () => {
  it("ne dit mon accord donné que si c'est le mien", () => {
    expect(ownReviewOf(ready, { ...approved, approvedBySelf: true }).standing).toBe("approved");
    expect(ownReviewOf(ready, approved)).toEqual({ standing: null, effect: null });
  });

  it("ne dit ce que fera mon accord que si le démon le sait", () => {
    const effectWhen = (approvalMerges: boolean | null) =>
      ownReviewOf({ ...ready, approvalMerges }, awaited).effect;
    expect(effectWhen(true)).toBe("merges");
    expect(effectWhen(false)).toBe("unlocks");
    expect(effectWhen(null)).toBeNull();
  });
});

describe("parsePullRequestShow", () => {
  it.each([
    [true, true],
    [false, false],
    [undefined, null],
  ])("reads approvalMerges %s as %s", (approvalMerges, expected) => {
    const read = parsePullRequestShow(JSON.stringify({ ...recorded, approvalMerges }));
    expect(read?.recorded && read.pullRequest.approvalMerges).toBe(expected);
  });

  it("reads the pull request the session is recorded against", () => {
    expect(parsePullRequestShow(JSON.stringify(recorded))).toEqual({
      recorded: true,
      pullRequest: {
        number: 286,
        url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
        state: "open",
        draft: true,
        merge: "clean",
        checks: "passed",
        headSha: "2476632aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        approvalMerges: null,
        review: null,
      },
    });
  });

  it("reads the verdict of the reviewing agent and drops the axes it cannot name", () => {
    const read = parsePullRequestShow(
      JSON.stringify({
        ...recorded,
        review: {
          session: "relecture",
          agent: "Grok 4",
          commit: "2476632",
          state: "changes",
          at: "2026-12-13T09:00:00Z",
          stale: true,
          axes: [
            { axis: "bugs", remarks: 1 },
            { axis: "poetry", remarks: 1 },
            { axis: "docs", remarks: -1 },
          ],
        },
      }),
    );
    expect(read?.recorded && read.pullRequest.review).toEqual({
      agent: "Grok 4",
      commit: "2476632",
      state: "changes",
      at: "2026-12-13T09:00:00Z",
      stale: true,
      remarks: null,
      axes: [{ axis: "bugs", remarks: 1 }],
    });
  });

  it("reads a session with no recorded pull request", () => {
    expect(parsePullRequestShow('{"recorded":false}')).toEqual({ recorded: false });
  });

  it("names a state or merge value the UI does not know as unknown instead of guessing", () => {
    const read = parsePullRequestShow(
      JSON.stringify({ ...recorded, state: "queued", merge: "exploded" }),
    );
    expect(read).toEqual({
      recorded: true,
      pullRequest: expect.objectContaining({ state: "unknown", merge: "unknown" }),
    });
  });

  it("reads absent checks as unknown", () => {
    const read = parsePullRequestShow(JSON.stringify({ ...recorded, checks: undefined }));
    expect(read?.recorded && read.pullRequest.checks).toBe("unknown");
  });

  it("reads checks the daemon names unknown as an unknown state, not as a broken reply", () => {
    const read = parsePullRequestShow(JSON.stringify({ ...recorded, checks: "unknown" }));
    expect(read?.recorded && read.pullRequest.checks).toBe("unknown");
  });

  it.each(["", "queued", "PASSED", 3])("rejects a reply whose checks are %j", (checks) => {
    expect(parsePullRequestShow(JSON.stringify({ ...recorded, checks }))).toBeNull();
  });

  it.each([
    ["none", "di"],
    ["pending", "info"],
    ["passed", "sage"],
    ["failed", "ci-failed"],
    ["action_required", "warn"],
    ["unknown", "di"],
  ] as const)("tints checks %s in the %s tone", (checks, tone) => {
    expect(checksTone(checks)).toBe(tone);
  });

  it("keeps the draft flag only when it is true", () => {
    const read = parsePullRequestShow(JSON.stringify({ ...recorded, draft: "yes" }));
    expect(read?.recorded && read.pullRequest.draft).toBe(false);
  });

  it.each([
    ["a zero number", { number: 0 }],
    ["a fractional number", { number: 1.5 }],
    ["a recorded flag that is missing", { recorded: undefined }],
  ])("rejects a reply with %s", (_label, override) => {
    expect(parsePullRequestShow(JSON.stringify({ ...recorded, ...override }))).toBeNull();
  });

  it("rejects text that is not a reply", () => {
    expect(parsePullRequestShow("session n'a pas de pull request")).toBeNull();
    expect(parsePullRequestShow("[]")).toBeNull();
  });
});

describe("pull request links", () => {
  it.each([
    ["a javascript link", "javascript:alert(1)"],
    ["a plain http link", "http://github.com/Herrscherd/herrscher-desktop/pull/286"],
    ["a value that is not a URL", "pull/286"],
    ["an empty value", ""],
    ["a link carrying credentials", "https://github.com@evil.example/x"],
  ])("drops %s so no link is rendered", (_label, url) => {
    const read = parsePullRequestShow(JSON.stringify({ ...recorded, url }));
    expect(read?.recorded && read.pullRequest.url).toBeNull();
  });
});

describe("parsePullRequestDetails", () => {
  it("reads the title, the head and the base of the pull request", () => {
    expect(parsePullRequestDetails(JSON.stringify(status))).toEqual({
      title: "Rapprocher le shell",
      head: "feat/main-shell",
      base: "master",
    });
  });

  it("rejects a reply that is not a pull request", () => {
    expect(parsePullRequestDetails("session n'a pas de pull request")).toBeNull();
    expect(parsePullRequestDetails("[]")).toBeNull();
  });
});

describe("parseChecks", () => {
  it("keeps each check with its name, status, conclusion, link and duration", () => {
    expect(
      parseChecks(
        JSON.stringify([
          {
            name: "build",
            status: "completed",
            conclusion: "success",
            url: "https://ci/1",
            durationSeconds: 62,
          },
        ]),
      ),
    ).toEqual([
      {
        name: "build",
        status: "completed",
        conclusion: "success",
        url: "https://ci/1",
        durationSeconds: 62,
      },
    ]);
  });

  it("reads a check without a duration as one with an unknown duration", () => {
    expect(
      parseChecks(JSON.stringify([{ name: "lint", status: "in_progress", conclusion: "" }])),
    ).toEqual([
      {
        name: "lint",
        status: "in_progress",
        conclusion: "",
        url: null,
        durationSeconds: null,
      },
    ]);
  });

  it.each([
    ["a fraction of a second", 1.5],
    ["a negative number", -3],
    ["a text", "62"],
    ["null", null],
  ])("drops a duration that is %s", (_label, durationSeconds) => {
    expect(
      parseChecks(
        JSON.stringify([
          { name: "lint", status: "completed", conclusion: "success", durationSeconds },
        ]),
      ),
    ).toEqual([
      {
        name: "lint",
        status: "completed",
        conclusion: "success",
        url: null,
        durationSeconds: null,
      },
    ]);
  });

  it("keeps a zero duration, which the daemon writes for a check that finished at once", () => {
    expect(
      parseChecks(
        JSON.stringify([
          { name: "lint", status: "completed", conclusion: "success", durationSeconds: 0 },
        ]),
      ),
    ).toEqual([
      {
        name: "lint",
        status: "completed",
        conclusion: "success",
        url: null,
        durationSeconds: 0,
      },
    ]);
  });

  it("returns an empty list when the pull request has no checks", () => {
    expect(parseChecks("[]")).toEqual([]);
  });

  it("rejects a reply that is not a list", () => {
    expect(parseChecks('{"name":"build"}')).toBeNull();
  });

  it("skips a row that is not a check", () => {
    expect(
      parseChecks(JSON.stringify([1, { name: "lint", status: "queued", conclusion: "" }])),
    ).toEqual([
      { name: "lint", status: "queued", conclusion: "", url: null, durationSeconds: null },
    ]);
  });

  it("drops an unsafe check link and keeps the check", () => {
    expect(
      parseChecks(
        JSON.stringify([
          { name: "build", status: "completed", conclusion: "success", url: "javascript:void(0)" },
        ]),
      ),
    ).toEqual([
      {
        name: "build",
        status: "completed",
        conclusion: "success",
        url: null,
        durationSeconds: null,
      },
    ]);
  });
});

describe("knownValue", () => {
  it("returns the value when it is one of the known ones", () => {
    expect(knownValue(checkStatuses, "in_progress")).toBe("in_progress");
    expect(knownValue(checkConclusions, "timed_out")).toBe("timed_out");
    expect(knownValue(checkConclusions, "other")).toBe("other");
  });

  it("returns null for a value the UI does not know, so the raw text can be shown", () => {
    expect(knownValue(checkStatuses, "exploded")).toBeNull();
    expect(knownValue(checkConclusions, "")).toBeNull();
  });

  it("knows only the statuses and conclusions the daemon emits", () => {
    expect(checkStatuses).toEqual(["queued", "in_progress", "completed"]);
    expect(knownValue(checkStatuses, "waiting")).toBeNull();
    expect(knownValue(checkStatuses, "pending")).toBeNull();
    expect(knownValue(checkStatuses, "requested")).toBeNull();
    expect(knownValue(checkConclusions, "stale")).toBeNull();
    expect(knownValue(checkConclusions, "startup_failure")).toBeNull();
  });
});

describe("pull request watch target", () => {
  it.each([true, false])(
    "watches the session on the git tab whether or not it has a pull request (%s)",
    (hasPullRequest) => {
      expect(pullRequestWatchTarget("git", "alpha", hasPullRequest)).toBe("alpha");
    },
  );

  it("watches the session on the session tab when the list carries its pull request", () => {
    expect(pullRequestWatchTarget("context", "alpha", true)).toBe("alpha");
  });

  it("watches nothing on the session tab of a session without a pull request", () => {
    expect(pullRequestWatchTarget("context", "alpha", false)).toBeNull();
  });

  it("watches nothing on the agents tab", () => {
    expect(pullRequestWatchTarget("agents", "alpha", true)).toBeNull();
  });
});
