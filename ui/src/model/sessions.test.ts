import { describe, expect, it } from "vitest";
import {
  isOpen,
  parseSessionList,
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
});
