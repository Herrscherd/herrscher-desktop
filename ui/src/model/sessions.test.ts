import { describe, expect, it } from "vitest";
import golden from "../../../schema/session_list.golden.json";
import {
  isOpen,
  keyedPreviousAgents,
  listedChecksOf,
  type PreviousAgent,
  parseSessionListing,
  previousAgentsCount,
  pullRequestMarkOf,
  type Session,
  shortTitleOf,
  skippedNoticeOf,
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
  repo: "herrscher",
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
    listingOf(JSON.stringify([{ ...row, name, parent, usage: { cost: 0, ...usage } }])) ?? [];
  if (session === undefined) {
    throw new Error(`fixture ${name} did not parse`);
  }
  return session;
}

function listingOf(json: string): Session[] | null {
  return parseSessionListing(json)?.sessions ?? null;
}

describe("parseSessionListing", () => {
  it("reads the session list the daemon prints", () => {
    const sessions = listingOf(JSON.stringify(golden));
    expect(sessions?.map((session) => session.name)).toEqual([
      "alpha",
      "beta",
      "gamma",
      "delta",
      "epsilon",
    ]);
    expect(sessions?.[0]).toMatchObject({
      name: "alpha",
      status: "paused",
      worktree: "/work/alpha",
      gateways: ["terminal", "chat"],
      usage: { costCap: 5, tokenCap: 1000, pausedReason: "cost", startedAt: null },
      previousAgents: [
        {
          name: "sub",
          status: "replied",
          endedAt: Date.parse("2026-12-04T09:00:00Z"),
          durationMilliseconds: 1200,
          cost: 0.5,
        },
      ],
      pullRequest: { number: 42, state: "open", draft: true, checks: "passed" },
      issue: { number: 512, checked: 2, total: 5 },
    });
  });

  it("reads a minimal session with the empty values of the daemon", () => {
    const epsilon = listingOf(JSON.stringify(golden))?.at(-1);
    expect(epsilon).toEqual({
      name: "epsilon",
      agent: "agent-a",
      project: "herrscher",
      status: "running",
      worktree: "/work/epsilon",
      host: "",
      branch: "",
      account: "main",
      gateways: [],
      task: "",
      title: "",
      brief: "",
      parent: "",
      usage: null,
      previousAgents: [],
      toolAccess: null,
      pullRequest: null,
      issue: null,
    });
  });

  it("reads the usage block into the interface's names", () => {
    const [session] =
      listingOf(
        JSON.stringify([
          {
            ...row,
            usage: {
              cost: 0.42,
              tokens_in: 1200,
              tokens_out: 300,
              turns: 3,
              started_at: "2026-12-06T09:00:00Z",
              tool_calls: 3,
              messages: 5,
              last_turn_ms: 161000,
              last_reply: "six dans le TUI, huit dans le web",
            },
          },
        ]),
      ) ?? [];
    expect(session?.usage).toEqual({
      cost: 0.42,
      tokensIn: 1200,
      tokensOut: 300,
      turns: 3,
      costCap: 0,
      tokenCap: 0,
      startedAt: Date.parse("2026-12-06T09:00:00Z"),
      pausedReason: "",
      toolCalls: 3,
      messages: 5,
      lastTurnMs: 161000,
      lastReply: "six dans le TUI, huit dans le web",
    });
  });

  it("reads the brief and the agents closed under a parent, dropping the ones without an end date", () => {
    const [session] =
      listingOf(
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
              { name: "fin-vide", status: "interrupted", ended_at: "" },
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
      { name: "fin-vide", status: "interrupted", endedAt: null, durationMilliseconds: 0, cost: 0 },
    ]);
  });

  it("reads the checks of the pull request and reads an absent one as unknown", () => {
    const pullRequestOf = (checks?: string) =>
      listingOf(
        JSON.stringify([
          { ...row, pullRequest: { number: 286, state: "open", draft: false, checks } },
        ]),
      )?.[0]?.pullRequest;
    expect(pullRequestOf("failed")?.checks).toBe("failed");
    expect(pullRequestOf("action_required")?.checks).toBe("action_required");
    expect(pullRequestOf()?.checks).toBe("unknown");
  });

  it("reads the issue of the session with its checked and total boxes", () => {
    const [session] =
      listingOf(JSON.stringify([{ ...row, issue: { number: 276, checked: 3, total: 8 } }])) ?? [];
    expect(session?.issue).toEqual({ number: 276, checked: 3, total: 8 });
  });

  it("keeps the issue number alone when the daemon omits the boxes", () => {
    const [session] = listingOf(JSON.stringify([{ ...row, issue: { number: 276 } }])) ?? [];
    expect(session?.issue).toEqual({ number: 276, checked: null, total: null });
  });

  it("drops the boxes of an issue that checks more than there are, and keeps the session", () => {
    const [session] =
      listingOf(JSON.stringify([{ ...row, issue: { number: 276, checked: 9, total: 8 } }])) ?? [];
    expect(session?.name).toBe("fix-auth");
    expect(session?.issue).toEqual({ number: 276, checked: null, total: null });
  });

  it("reads no pull request and no issue when the daemon sends none", () => {
    const [session] = listingOf(JSON.stringify([row])) ?? [];
    expect(session?.pullRequest).toBeNull();
    expect(session?.issue).toBeNull();
  });

  it("accepts a field the schema does not know, from a newer daemon", () => {
    const [session] =
      listingOf(
        JSON.stringify([{ ...row, added_by_newer_daemon: true, usage: { cost: 1, mystery: 2 } }]),
      ) ?? [];
    expect(session?.name).toBe("fix-auth");
    expect(session?.usage?.cost).toBe(1);
  });

  it.each([
    ["an unknown status", { status: "lost" }],
    [
      "an unknown checks state",
      { pullRequest: { number: 12, state: "open", draft: false, checks: "exploded" } },
    ],
    ["no host", { host: undefined }],
    ["an unknown pull request state", { pullRequest: { number: 12, state: "vide", draft: false } }],
    ["an unknown agent state", { previousAgents: [{ name: "x", status: "vide", ended_at: "" }] }],
  ])("drops only the row with %s and keeps the others", (_label, override) => {
    const broken = { ...row, ...override };
    const sessions = listingOf(JSON.stringify([row, broken, { ...row, name: "kept" }]));
    expect(sessions?.map((session) => session.name)).toEqual(["fix-auth", "kept"]);
  });

  it("refuses a reply that is not a list of sessions", () => {
    expect(listingOf("2 sessions")).toBeNull();
    expect(listingOf("{}")).toBeNull();
  });

  it.each([
    [0, 0],
    [1, 1],
    [3, 3],
  ])("counts %i dropped row(s) and keeps the others", (dropped, count) => {
    const broken = { ...row, status: "vide" };
    const rows = [row, ...Array.from({ length: dropped }, () => broken), { ...row, name: "kept" }];
    const listing = parseSessionListing(JSON.stringify(rows));
    expect(listing?.skipped).toBe(count);
    expect(listing?.sessions.map((session) => session.name)).toEqual(["fix-auth", "kept"]);
  });

  it("counts no dropped row in the golden list the daemon prints", () => {
    expect(parseSessionListing(JSON.stringify(golden))?.skipped).toBe(0);
  });

  it("counts nothing for a reply it refuses", () => {
    expect(parseSessionListing("{}")).toBeNull();
  });
});

describe("isOpen", () => {
  it("hides archived sessions only", () => {
    const [running] = listingOf(JSON.stringify([row])) ?? [];
    const [archived] = listingOf(JSON.stringify([{ ...row, status: "archived" }])) ?? [];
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
    listingOf(JSON.stringify([{ ...row, pullRequest: { number: 276, ...pullRequest } }])) ?? [];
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

  it("shows an open draft in the sage tone while its checks still run", () => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: true, checks: "pending" }), false)
        ?.tone,
    ).toBe("sage");
  });

  it("dims a closed or a merged pull request", () => {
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
  ] as const)("tints an open pull request whose checks are %s in the %s tone", (checks, tone) => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: false, checks }), false)?.tone,
    ).toBe(tone);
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

  it("shows a draft as open and dims a closed pull request, whatever their checks", () => {
    expect(
      pullRequestMarkOf(withPullRequest({ state: "open", draft: true, checks: "failed" }), false)
        ?.tone,
    ).toBe("sage");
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

  it("lists the checks as unknown when the daemon sends none", () => {
    expect(listedChecksOf(withPullRequest({ state: "open", draft: false }))).toEqual({
      number: 276,
      checks: "unknown",
    });
  });

  it("dims an open pull request whose checks the daemon did not send", () => {
    expect(pullRequestMarkOf(withPullRequest({ state: "open", draft: false }), false)?.tone).toBe(
      "di",
    );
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

describe("shortTitleOf", () => {
  it.each([
    ["Inventaire du protocole client", "Inventaire du protocole"],
    ["Relire le protocole client", "Relire le protocole"],
    ["Relire le schéma", "Relire le schéma"],
    ["Herrscherd/herrscher-desktop#529 suite", "Herrscherd/herrscher-desktop#529"],
  ])("keeps the first whole words of %s", (title, short) => {
    expect(shortTitleOf({ ...sessionNamed("revue", {}), title })).toBe(short);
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

describe("skippedNoticeOf", () => {
  it("shows no notice when no row was dropped", () => {
    expect(skippedNoticeOf(0)).toBeNull();
  });

  it("names the single dropped row in the singular", () => {
    expect(skippedNoticeOf(1)).toEqual({ key: "sessions.skipped.one", params: { count: 1 } });
  });

  it("names the dropped rows in the plural", () => {
    expect(skippedNoticeOf(3)).toEqual({ key: "sessions.skipped.many", params: { count: 3 } });
  });
});

describe("previousAgentsCount", () => {
  const listed = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ name: `a${index}` }) as PreviousAgent);

  it("trusts the announced total and never goes below what is listed", () => {
    expect(previousAgentsCount({ previousAgents: listed(1), previousAgentsTotal: 31 })).toEqual({
      total: 31,
      capped: false,
    });
    expect(previousAgentsCount({ previousAgents: listed(3), previousAgentsTotal: 2 }).total).toBe(
      3,
    );
  });

  it("says the count is a floor once the list is full and no total is announced", () => {
    expect(previousAgentsCount({ previousAgents: listed(19) })).toEqual({
      total: 19,
      capped: false,
    });
    expect(previousAgentsCount({ previousAgents: listed(20) })).toEqual({
      total: 20,
      capped: true,
    });
  });
});

describe("keyedPreviousAgents", () => {
  const ended = (name: string, endedAt: number) => ({ name, endedAt }) as PreviousAgent;
  const keysOf = (agents: PreviousAgent[]) => keyedPreviousAgents(agents).map(({ key }) => key);

  it("keeps the key of an agent when a newer one is listed before it", () => {
    const older = ended("lecteur", 1000);
    const newer = ended("lecteur", 2000);
    expect(keysOf([newer, older])[1]).toBe(keysOf([older])[0]);
  });

  it("gives two agents of the same name and end two keys", () => {
    const twin = ended("lecteur", 1000);
    expect(new Set(keysOf([twin, twin])).size).toBe(2);
  });
});

describe("the optional facts of a row", () => {
  function factsOf(fields: Record<string, unknown>) {
    return listingOf(JSON.stringify([{ ...row, ...fields }]))?.[0];
  }

  it("are read when the daemon announces them", () => {
    const facts = {
      openPullRequests: 3,
      role: "review",
      activity: "lit web/",
      taskDone: true,
      previousAgentsTotal: 31,
    };
    expect(factsOf(facts)).toMatchObject(facts);
  });

  it("dates the running turn, and forgets a start that is not an instant", () => {
    expect(factsOf({ turnStartedAt: "2026-12-16T14:02:00Z" })?.turnStartedAt).toBe(
      Date.parse("2026-12-16T14:02:00Z"),
    );
    expect(factsOf({ turnStartedAt: "bientôt" })).not.toHaveProperty("turnStartedAt");
  });

  it("disent où la session est suivie, sans les places illisibles", () => {
    const follows = [
      {
        gateway: "discord",
        place: "Studio",
        threadCreatedAt: "2026-12-16T14:02:00Z",
        level: "all",
      },
      { gateway: "telegram", level: "partout" },
      { place: "sans passerelle" },
      "discord",
    ];
    expect(factsOf({ follows })?.follows).toEqual([
      {
        gateway: "discord",
        place: "Studio",
        threadCreatedAt: Date.parse("2026-12-16T14:02:00Z"),
        level: "all",
      },
      { gateway: "telegram", place: "", threadCreatedAt: null, level: null },
    ]);
  });

  it("stay absent when missing or unusable", () => {
    for (const fields of [
      {},
      {
        openPullRequests: 0,
        role: "autre",
        activity: "",
        taskDone: false,
        previousAgentsTotal: 0,
        follows: [{ place: "sans passerelle" }],
      },
    ]) {
      const session = factsOf(fields);
      for (const key of [
        "openPullRequests",
        "role",
        "activity",
        "taskDone",
        "previousAgentsTotal",
        "follows",
      ]) {
        expect(session).not.toHaveProperty(key);
      }
    }
  });
});
