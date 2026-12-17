import { describe, expect, it } from "vitest";
import {
  isOpen,
  listedChecksOf,
  parseSessionList,
  pullRequestMarkOf,
  type Session,
  sortRecent,
  statusTone,
  titleOf,
  withTitles,
} from "./sessions";

const row = {
  id: "fix-auth",
  incarnation: "i1",
  name: "fix-auth",
  agent: "claude",
  project: "herrscher",
  status: "running",
  worktree: "/w/fix-auth",
  gateways: ["discord"],
  host: "",
  branch: "",
  account: "",
  resumable: true,
  usage: {
    cost: 0.42,
    tokens_in: 1200,
    tokens_out: 300,
    turns: 3,
    cost_cap: 2,
    token_cap: 200000,
    started_at: "2026-12-06T09:00:00Z",
  },
};

function sessionNamed(name: string, usage: Record<string, unknown>, parent = ""): Session {
  const [session] =
    parseSessionList(JSON.stringify([{ ...row, name, parent, usage: { cost: 0, ...usage } }])) ??
    [];
  if (session === undefined) {
    throw new Error(`fixture ${name} did not parse`);
  }
  return session;
}

describe("parseSessionList", () => {
  it("reads every field the list prints", () => {
    expect(parseSessionList(JSON.stringify([row]))).toEqual([
      {
        name: "fix-auth",
        agent: "claude",
        project: "herrscher",
        status: "running",
        worktree: "/w/fix-auth",
        gateways: ["discord"],
        host: "",
        branch: "",
        account: "",
        task: "",
        title: "",
        brief: "",
        parent: "",
        previousAgents: [],
        pullRequest: null,
        issue: null,
        usage: {
          cost: 0.42,
          tokensIn: 1200,
          tokensOut: 300,
          turns: 3,
          costCap: 2,
          tokenCap: 200000,
          startedAt: Date.parse("2026-12-06T09:00:00Z"),
          pausedReason: "",
          toolCalls: 0,
          messages: 0,
          lastTurnMs: 0,
          lastReply: "",
        },
      },
    ]);
  });

  it("reads the sub-agent summary of the usage block", () => {
    const [session] =
      parseSessionList(
        JSON.stringify([
          {
            ...row,
            usage: {
              cost: 0.31,
              turns: 2,
              started_at: "2026-12-06T09:00:00Z",
              tool_calls: 3,
              messages: 5,
              last_turn_ms: 161000,
              last_reply: "six dans le TUI, huit dans le web",
            },
          },
        ]),
      ) ?? [];
    expect(session?.usage).toMatchObject({
      toolCalls: 3,
      messages: 5,
      lastTurnMs: 161000,
      lastReply: "six dans le TUI, huit dans le web",
    });
  });

  it("reads the brief and the agents closed under a parent, keeping the ones it can show", () => {
    const [session] =
      parseSessionList(
        JSON.stringify([
          {
            ...row,
            brief: "lis le client TUI et liste chaque message du protocole",
            previousAgents: [
              {
                name: "inventaire-web",
                status: "replied",
                ended_at: "2026-12-06T10:00:00Z",
                duration_ms: 161000,
                cost: 0.31,
              },
              { name: "sans-date", status: "open" },
              { name: "fin-vide", status: "interrupted", ended_at: "" },
              { name: "", status: "replied" },
              { name: "statut-inconnu", status: "vide" },
            ],
          },
        ]),
      ) ?? [];
    expect(session?.brief).toBe("lis le client TUI et liste chaque message du protocole");
    expect(session?.previousAgents).toEqual([
      {
        name: "inventaire-web",
        status: "replied",
        endedAt: Date.parse("2026-12-06T10:00:00Z"),
        durationMilliseconds: 161000,
        cost: 0.31,
      },
      { name: "sans-date", status: "open", endedAt: null, durationMilliseconds: 0, cost: 0 },
      { name: "fin-vide", status: "interrupted", endedAt: null, durationMilliseconds: 0, cost: 0 },
    ]);
  });

  it("reads the pull request number, state and draft when the session has one", () => {
    const [session] =
      parseSessionList(
        JSON.stringify([
          {
            ...row,
            pullRequest: {
              number: 276,
              state: "open",
              draft: true,
              url: "https://example.test/pr/276",
            },
          },
        ]),
      ) ?? [];
    expect(session?.pullRequest).toEqual({
      number: 276,
      state: "open",
      draft: true,
      checks: "unknown",
    });
  });

  it("reads the checks of the pull request, and nulls checks it cannot read", () => {
    const pullRequestOf = (checks: unknown) =>
      parseSessionList(
        JSON.stringify([{ ...row, pullRequest: { number: 286, state: "open", checks } }]),
      )?.[0]?.pullRequest;
    expect(pullRequestOf("failed")?.checks).toBe("failed");
    expect(pullRequestOf("action_required")?.checks).toBe("action_required");
    expect(pullRequestOf("exploded")?.checks).toBeNull();
    expect(pullRequestOf("")?.checks).toBeNull();
  });

  it.each([
    ["a negative count", { number: 276, checked: -1, total: 8 }],
    ["a count that is not a number", { number: 276, checked: "3", total: 8 }],
  ])("keeps the issue number and drops the boxes for %s", (_label, issue) => {
    const [session] = parseSessionList(JSON.stringify([{ ...row, issue }])) ?? [];
    expect(session?.issue).toEqual({ number: 276, checked: null, total: null });
  });

  it("reads an issue with its number alone when the daemon omits the boxes", () => {
    const [omitted] = parseSessionList(JSON.stringify([{ ...row, issue: { number: 276 } }])) ?? [];
    const [half] =
      parseSessionList(JSON.stringify([{ ...row, issue: { number: 276, checked: 3 } }])) ?? [];
    expect(omitted?.issue).toEqual({ number: 276, checked: null, total: null });
    expect(half?.issue).toEqual({ number: 276, checked: null, total: null });
  });

  it("reads the issue of the session with its checked and total boxes", () => {
    const [session] =
      parseSessionList(
        JSON.stringify([{ ...row, issue: { number: 276, checked: 3, total: 8 } }]),
      ) ?? [];
    expect(session?.issue).toEqual({ number: 276, checked: 3, total: 8 });
  });

  it("reads no issue when the daemon sends none or a zero one", () => {
    const [absent] = parseSessionList(JSON.stringify([row])) ?? [];
    const [zero] =
      parseSessionList(JSON.stringify([{ ...row, issue: { number: 0, checked: 0, total: 0 } }])) ??
      [];
    expect(absent?.issue).toBeNull();
    expect(zero?.issue).toBeNull();
  });

  it.each([
    ["a fractional number", { number: 1.5, checked: 1, total: 2 }],
    ["a zero number", { number: 0 }],
    ["a negative number", { number: -276 }],
    ["more boxes checked than there are", { number: 276, checked: 9, total: 8 }],
    ["a text instead of a block", "276"],
  ])("drops an issue with %s and keeps the session", (_label, issue) => {
    const [session] = parseSessionList(JSON.stringify([{ ...row, issue }])) ?? [];
    expect(session?.name).toBe("fix-auth");
    expect(session?.issue).toBeNull();
  });

  it("reads no pull request when the daemon sends none", () => {
    const [session] = parseSessionList(JSON.stringify([row])) ?? [];
    expect(session?.pullRequest).toBeNull();
  });

  it("drops a pull request whose number is not a positive whole number", () => {
    for (const number of [0, -3, 1.5, "276", null]) {
      const [session] =
        parseSessionList(JSON.stringify([{ ...row, pullRequest: { number, state: "open" } }])) ??
        [];
      expect(session?.pullRequest).toBeNull();
    }
  });

  it("keeps the pull request number and nulls the state and draft it cannot read", () => {
    const [session] =
      parseSessionList(
        JSON.stringify([{ ...row, pullRequest: { number: 12, state: "vide", draft: "oui" } }]),
      ) ?? [];
    expect(session?.pullRequest).toEqual({
      number: 12,
      state: null,
      draft: null,
      checks: "unknown",
    });
  });

  it("keeps a session without agent or usage", () => {
    const bare = {
      name: "notes",
      agent: "",
      project: "",
      status: "paused",
      worktree: "",
      gateways: [],
      host: "",
      branch: "",
      account: "",
    };
    const [session] = parseSessionList(JSON.stringify([bare])) ?? [];
    expect(session?.agent).toBe("");
    expect(session?.usage).toBeNull();
  });

  it("refuses a reply that is not a list of sessions", () => {
    expect(parseSessionList("2 sessions")).toBeNull();
    expect(parseSessionList("{}")).toBeNull();
    expect(parseSessionList(JSON.stringify([{ ...row, status: "lost" }]))).toBeNull();
    expect(parseSessionList(JSON.stringify([{ ...row, name: "" }]))).toBeNull();
  });
});

describe("isOpen", () => {
  it("hides archived sessions only", () => {
    const [running] = parseSessionList(JSON.stringify([row])) ?? [];
    const [archived] = parseSessionList(JSON.stringify([{ ...row, status: "archived" }])) ?? [];
    expect(running && isOpen(running)).toBe(true);
    expect(archived && isOpen(archived)).toBe(false);
  });
});

describe("sortRecent", () => {
  it("lists the most recently started session first and unstarted ones last", () => {
    const sessions = [
      sessionNamed("older", { started_at: "2026-12-05T10:00:00Z" }),
      sessionNamed("unknown", {}),
      sessionNamed("newest", { started_at: "2026-12-06T08:00:00Z" }),
    ];
    expect(sortRecent(sessions).map((session) => session.name)).toEqual([
      "newest",
      "older",
      "unknown",
    ]);
  });

  it("does not reorder the list it was given", () => {
    const sessions = [
      sessionNamed("a", { started_at: "2026-12-05T10:00:00Z" }),
      sessionNamed("b", { started_at: "2026-12-06T08:00:00Z" }),
    ];
    sortRecent(sessions);
    expect(sessions.map((session) => session.name)).toEqual(["a", "b"]);
  });
});

describe("statusTone", () => {
  it("shows a running session in blue, a paused one in yellow and an archived one in grey", () => {
    expect(statusTone("running")).toBe("info");
    expect(statusTone("paused")).toBe("warn");
    expect(statusTone("archived")).toBe("di");
  });
});

function withPullRequest(pullRequest: Record<string, unknown>): Session {
  const [session] =
    parseSessionList(JSON.stringify([{ ...row, pullRequest: { number: 276, ...pullRequest } }])) ??
    [];
  if (session === undefined) {
    throw new Error("fixture with a pull request did not parse");
  }
  return session;
}

describe("pullRequestMarkOf", () => {
  it("shows an open pull request with its number in the sage tone", () => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: false, checks: "passed" }), false),
    ).toEqual({
      number: "276",
      tone: "sage",
      showsCiFailed: false,
    });
  });

  it("dims an open draft, a closed or a merged pull request", () => {
    expect(pullRequestMarkOf(withPullRequest({ state: "open", draft: true }), false)?.tone).toBe(
      "di",
    );
    expect(pullRequestMarkOf(withPullRequest({ state: "closed", draft: false }), false)?.tone).toBe(
      "di",
    );
    expect(pullRequestMarkOf(withPullRequest({ state: "merged", draft: false }), false)?.tone).toBe(
      "di",
    );
  });

  it.each([
    ["passed", "sage"],
    ["pending", "info"],
    ["failed", "ci-failed"],
    ["action_required", "warn"],
    ["none", "sage"],
    ["unknown", "di"],
  ] as const)("tints an open pull request whose checks are %s in the %s tone", (checks, tone) => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: false, checks }), false)?.tone,
    ).toBe(tone);
  });

  it("keeps an open pull request with no checks field in the neutral tone", () => {
    const session = withPullRequest({ state: "open", draft: false });
    const withoutChecks = {
      ...session,
      pullRequest: session.pullRequest === null ? null : { ...session.pullRequest, checks: null },
    };
    expect(pullRequestMarkOf(withoutChecks, false)?.tone).toBe("di");
  });

  it("flags an open pull request whose checks failed, and only that one, as showing its failed checks", () => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: false, checks: "failed" }), false),
    ).toEqual({ number: null, tone: "ci-failed", showsCiFailed: true });
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: true, checks: "failed" }), false)
        ?.showsCiFailed,
    ).toBe(false);
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: false, checks: "passed" }), false)
        ?.showsCiFailed,
    ).toBe(false);
  });

  it("lets a pending approval take the row over failed checks", () => {
    const failed = withPullRequest({ state: "open", draft: false, checks: "failed" });
    expect(pullRequestMarkOf(failed, true)?.showsCiFailed).toBe(false);
  });

  it("keeps the number of a pull request whose failed checks an approval takes over", () => {
    const failed = withPullRequest({ state: "open", draft: false, checks: "failed" });
    expect(pullRequestMarkOf(failed, true)).toEqual({
      number: "276",
      tone: "ci-failed",
      showsCiFailed: false,
    });
  });

  it("shows failed checks when no approval waits", () => {
    const failed = withPullRequest({ state: "open", draft: false, checks: "failed" });
    expect(pullRequestMarkOf(failed, false)?.showsCiFailed).toBe(true);
  });

  it("shows neither when the checks did not fail, whether or not an approval waits", () => {
    const passed = withPullRequest({ state: "open", draft: false, checks: "passed" });
    expect(pullRequestMarkOf(passed, false)?.showsCiFailed).toBe(false);
    expect(pullRequestMarkOf(passed, true)?.showsCiFailed).toBe(false);
  });

  it("dims a draft or closed pull request whatever its checks", () => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: true, checks: "failed" }), false)
        ?.tone,
    ).toBe("di");
    expect(
      pullRequestMarkOf(withPullRequest({ state: "closed", draft: false, checks: "failed" }), false)
        ?.tone,
    ).toBe("di");
  });

  it("shows nothing for a session without a pull request", () => {
    expect(pullRequestMarkOf(sessionNamed("revue", {}), false)).toBeNull();
  });

  it("keeps the number of a pull request whose checks did not fail", () => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: false, checks: "pending" }), false)
        ?.number,
    ).toBe("276");
  });
});

describe("listedChecksOf", () => {
  it("lists the checks state of the pull request as the list carries it", () => {
    expect(
      listedChecksOf(withPullRequest({ state: "open", draft: false, checks: "failed" })),
    ).toEqual({
      number: 276,
      checks: "failed",
    });
  });

  it("lists an unknown checks state when the list carries an unrecognised one", () => {
    expect(
      listedChecksOf(withPullRequest({ state: "open", draft: false, checks: "exploded" })),
    ).toEqual({
      number: 276,
      checks: "unknown",
    });
  });

  it("lists nothing for a session without a pull request", () => {
    expect(listedChecksOf(sessionNamed("revue", {}))).toBeNull();
  });
});

describe("titleOf", () => {
  it("prefers the task, and falls back to the session name", () => {
    expect(titleOf(sessionNamed("revue", {}))).toBe("revue");
    expect(titleOf({ ...sessionNamed("revue", {}), task: "Relire le schéma" })).toBe(
      "Relire le schéma",
    );
  });

  it("shows the daemon title ahead of the task when the session has one", () => {
    const session = {
      ...sessionNamed("revue", {}),
      task: "Relire le schéma",
      title: "Inventaire du protocole client",
    };
    expect(titleOf(session)).toBe("Inventaire du protocole client");
  });

  it("falls back to the task when the title is empty, as when the daemon omits it", () => {
    expect(titleOf({ ...sessionNamed("revue", {}), task: "Relire le schéma", title: "" })).toBe(
      "Relire le schéma",
    );
  });

  it("falls back to the session name when neither a title nor a task is set", () => {
    expect(titleOf({ ...sessionNamed("revue", {}), task: "", title: "" })).toBe("revue");
  });
});

describe("withTitles", () => {
  it("gives each session the title the daemon reports for its name", () => {
    const sessions = [sessionNamed("fix-auth", {}), sessionNamed("revue", {})];
    const titled = withTitles(sessions, (name) => (name === "fix-auth" ? "Correction auth" : ""));
    expect(titled.map((session) => session.title)).toEqual(["Correction auth", ""]);
  });

  it("keeps the same objects when no title changed, so nothing re-renders", () => {
    const sessions = [{ ...sessionNamed("fix-auth", {}), title: "Correction auth" }];
    expect(withTitles(sessions, () => "Correction auth")).toBe(sessions);
  });

  it("clears a title the daemon no longer reports", () => {
    const sessions = [{ ...sessionNamed("fix-auth", {}), title: "Ancien titre" }];
    expect(withTitles(sessions, () => "")[0]?.title).toBe("");
  });

  it("returns a new list in which only the retitled session is a new object", () => {
    const untouched = { ...sessionNamed("revue", {}), title: "Relecture" };
    const sessions = [{ ...sessionNamed("fix-auth", {}), title: "Ancien titre" }, untouched];
    const titled = withTitles(sessions, (name) =>
      name === "fix-auth" ? "Correction auth" : "Relecture",
    );
    expect(titled).not.toBe(sessions);
    expect(titled[0]?.title).toBe("Correction auth");
    expect(titled[1]).toBe(untouched);
    expect(titled[0]).not.toBe(sessions[0]);
  });

  it("keeps an untouched session that comes before the first retitled one", () => {
    const untouched = { ...sessionNamed("revue", {}), title: "Relecture" };
    const sessions = [untouched, { ...sessionNamed("fix-auth", {}), title: "Ancien titre" }];
    const titled = withTitles(sessions, (name) =>
      name === "fix-auth" ? "Correction auth" : "Relecture",
    );
    expect(titled[0]).toBe(untouched);
    expect(titled[1]?.title).toBe("Correction auth");
    expect(titled[1]).not.toBe(sessions[1]);
  });
});
