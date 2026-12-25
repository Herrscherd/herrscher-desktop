import { describe, expect, it } from "vitest";
import { DaemonClock } from "./clock.svelte";
import type { Session, SessionUsage } from "./sessions";
import {
  lastFlags,
  launchedByText,
  lineageOf,
  parentChain,
  rootOf,
  runningCountOf,
  subagentIn,
  subagentsOf,
  subagentThread,
  topLevel,
} from "./subagents";

const now = Date.parse("2026-12-07T14:10:00Z");

function session(name: string, parent: string, overrides: Partial<Session> = {}): Session {
  return {
    name,
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: `/w/${name}`,
    gateways: [],
    host: "",
    branch: "",
    account: "",
    task: `tâche ${name}`,
    title: "",
    brief: "",
    parent,
    previousAgents: [],
    toolAccess: null,
    pullRequest: null,
    issue: null,
    usage: {
      cost: 0.31,
      tokensIn: 1200,
      tokensOut: 300,
      turns: 3,
      costCap: 0,
      tokenCap: 0,
      startedAt: Date.parse("2026-12-07T14:03:00Z"),
      pausedReason: "",
      toolCalls: 0,
      messages: 0,
      lastTurnMs: 0,
      lastReply: "",
    },
    ...overrides,
  };
}

function usageAt(instant: string, overrides: Partial<SessionUsage> = {}): SessionUsage {
  return {
    cost: 0,
    tokensIn: 0,
    tokensOut: 0,
    turns: 0,
    costCap: 0,
    tokenCap: 0,
    startedAt: Date.parse(instant),
    pausedReason: "",
    toolCalls: 0,
    messages: 0,
    lastTurnMs: 0,
    lastReply: "",
    ...overrides,
  };
}

function namesOf(rows: { session: Session; depth: number }[]): [string, number][] {
  return rows.map((row) => [row.session.name, row.depth]);
}

describe("subagentThread", () => {
  it("lists the children, then their own children right after each one", () => {
    const sessions = [
      session("lead", ""),
      session("inventaire-tui", "lead"),
      session("sous-sous", "inventaire-tui"),
      session("schema-draft", "lead"),
    ];
    const names = subagentThread(sessions, "lead", now).map((entry) => [entry.name, entry.depth]);
    expect(names).toEqual([
      ["inventaire-tui", 1],
      ["sous-sous", 2],
      ["schema-draft", 1],
    ]);
  });

  it("carries the summary of each sub-agent: calls, messages, last turn and last reply", () => {
    const sessions = [
      session("lead", ""),
      session("inventaire-tui", "lead", {
        usage: usageAt("2026-12-07T14:03:00Z", {
          toolCalls: 3,
          messages: 5,
          lastTurnMs: 8000,
          lastReply: "six dans le TUI, huit dans le web",
        }),
      }),
    ];
    expect(subagentThread(sessions, "lead", now)[0]).toMatchObject({
      toolCalls: 3,
      messages: 5,
      lastTurnMilliseconds: 8000,
      lastReply: "six dans le TUI, huit dans le web",
    });
  });

  it("orders siblings by launch time, oldest first, then by name", () => {
    const sessions = [
      session("lead", ""),
      session("alpha", "lead", { usage: usageAt("2026-12-07T14:08:00Z") }),
      session("gamma", "lead", { usage: usageAt("2026-12-07T14:03:00Z") }),
      session("beta", "lead", { usage: usageAt("2026-12-07T14:03:00Z") }),
    ];
    expect(subagentThread(sessions, "lead", now).map((entry) => entry.name)).toEqual([
      "beta",
      "gamma",
      "alpha",
    ]);
  });

  it("leaves out the sessions that belong to another lead", () => {
    const sessions = [
      session("lead", ""),
      session("autre", ""),
      session("enfant", "autre"),
      session("mien", "lead"),
    ];
    expect(subagentThread(sessions, "lead", now).map((entry) => entry.name)).toEqual(["mien"]);
  });

  it("gives the elapsed time only to a running sub-agent that has a start", () => {
    const sessions = [
      session("lead", ""),
      session("en-cours", "lead"),
      session("en-pause", "lead", { status: "paused" }),
      session("sans-debut", "lead", { usage: null }),
    ];
    const entries = Object.fromEntries(
      subagentThread(sessions, "lead", now).map((entry) => [entry.name, entry]),
    );
    expect(entries["en-cours"]?.elapsedMilliseconds).toBe(7 * 60_000);
    expect(entries["en-pause"]?.elapsedMilliseconds).toBeNull();
    expect(entries["sans-debut"]?.elapsedMilliseconds).toBeNull();
  });

  it("gives no elapsed time before the daemon clock is known, rather than zero", () => {
    const sessions = [session("lead", ""), session("en-cours", "lead")];
    expect(subagentThread(sessions, "lead", null)[0]?.elapsedMilliseconds).toBeNull();
  });

  it("never reports a negative elapsed time", () => {
    const sessions = [
      session("lead", ""),
      session("futur", "lead", { usage: usageAt("2026-12-07T14:30:00Z") }),
    ];
    expect(subagentThread(sessions, "lead", now)[0]?.elapsedMilliseconds).toBe(0);
  });

  it("carries the cost, the turns, the task and the agent of each sub-agent", () => {
    const sessions = [session("lead", ""), session("revue", "lead")];
    expect(subagentThread(sessions, "lead", now)).toEqual([
      {
        name: "revue",
        depth: 1,
        status: "running",
        task: "tâche revue",
        agent: "claude",
        account: "",
        cost: 0.31,
        turns: 3,
        toolCalls: 0,
        messages: 0,
        lastTurnMilliseconds: 0,
        lastReply: "",
        elapsedMilliseconds: 7 * 60_000,
      },
    ]);
  });

  it("reports no cost and zero turns when the daemon sent no usage", () => {
    const sessions = [session("lead", ""), session("neuf", "lead", { usage: null })];
    expect(subagentThread(sessions, "lead", now)[0]).toMatchObject({ cost: null, turns: 0 });
  });

  it("is empty for a member of a parent cycle", () => {
    const sessions = [session("lead", "a"), session("a", "lead")];
    expect(subagentThread(sessions, "lead", now)).toEqual([]);
  });

  it("lists the child of a session that names itself as parent, and stops there", () => {
    const sessions = [session("moi", "moi"), session("enfant", "moi")];
    expect(subagentThread(sessions, "moi", now).map((entry) => entry.name)).toEqual(["enfant"]);
  });
});

describe("topLevel", () => {
  it("drops the sub-agents and keeps the sessions they hang from", () => {
    const sessions = [session("lead", ""), session("scout", "lead"), session("solo", "")];
    expect(topLevel(sessions).map((item) => item.name)).toEqual(["lead", "solo"]);
  });

  it("keeps a session whose parent is absent", () => {
    const sessions = [
      session("lead", ""),
      session("scout", "lead"),
      session("orphan", "closed-lead"),
    ];
    expect(topLevel(sessions).map((item) => item.name)).toEqual(["lead", "orphan"]);
  });

  it("keeps every member of a parent cycle, so no session disappears", () => {
    const sessions = [session("a", "b"), session("b", "a")];
    expect(topLevel(sessions).map((item) => item.name)).toEqual(["a", "b"]);
  });

  it("keeps a session that names itself as parent", () => {
    const sessions = [session("moi", "moi")];
    expect(topLevel(sessions).map((item) => item.name)).toEqual(["moi"]);
  });

  it("leaves a sub-agent of a cycle member below that member", () => {
    const sessions = [session("a", "b"), session("b", "a"), session("c", "a")];
    expect(topLevel(sessions).map((item) => item.name)).toEqual(["a", "b"]);
  });
});

describe("parentChain", () => {
  it("lists the ancestors from the root down to the direct parent", () => {
    const sessions = [session("lead", ""), session("mid", "lead"), session("leaf", "mid")];
    expect(parentChain(sessions, "leaf").map((item) => item.name)).toEqual(["lead", "mid"]);
  });

  it("is empty for a top-level session", () => {
    const sessions = [session("lead", ""), session("mid", "lead")];
    expect(parentChain(sessions, "lead")).toEqual([]);
  });

  it("is empty when the parent is not in the list", () => {
    const sessions = [session("orphan", "closed-lead")];
    expect(parentChain(sessions, "orphan")).toEqual([]);
  });

  it("is empty for a name that is not in the list", () => {
    expect(parentChain([session("lead", "")], "absent")).toEqual([]);
  });

  it("is empty for a member of a parent cycle", () => {
    const sessions = [session("a", "b"), session("b", "a")];
    expect(parentChain(sessions, "a")).toEqual([]);
  });

  it("is empty for a session that names itself as parent", () => {
    expect(parentChain([session("moi", "moi")], "moi")).toEqual([]);
  });
});

describe("subagentsOf", () => {
  it("returns the sub-agents whose parent is the given session", () => {
    const sessions = [
      session("lead", ""),
      session("scout", "lead"),
      session("other", ""),
      session("writer", "lead"),
    ];
    expect(subagentsOf(sessions, "lead").map((item) => item.name)).toEqual(["scout", "writer"]);
    expect(subagentsOf(sessions, "scout")).toEqual([]);
  });

  it("leaves out a member of a parent cycle that names the session as its parent", () => {
    const sessions = [session("a", "b"), session("b", "a")];
    expect(subagentsOf(sessions, "a")).toEqual([]);
  });
});

describe("parent cycle contract", () => {
  it("gives a pure cycle no ancestors, no thread and no sub-agents", () => {
    const sessions = [session("a", "b"), session("b", "a")];
    expect(parentChain(sessions, "a")).toEqual([]);
    expect(subagentThread(sessions, "a", now)).toEqual([]);
    expect(subagentsOf(sessions, "a")).toEqual([]);
  });

  it("gives a sub-agent of a cycle member that member as its only ancestor", () => {
    const sessions = [session("a", "b"), session("b", "a"), session("c", "a")];
    expect(parentChain(sessions, "c").map((item) => item.name)).toEqual(["a"]);
    expect(subagentThread(sessions, "a", now).map((entry) => entry.name)).toEqual(["c"]);
    expect(subagentThread(sessions, "b", now)).toEqual([]);
  });
});

describe("lineageOf", () => {
  it("is empty for a top-level session", () => {
    expect(lineageOf([session("lead", "")], "lead")).toBeNull();
  });

  it("names the top root, the direct parent and every descendant of the root", () => {
    const sessions = [
      session("lead", ""),
      session("inventaire-tui", "lead"),
      session("sous-sous", "inventaire-tui"),
      session("schema-draft", "lead"),
    ];
    const lineage = lineageOf(sessions, "sous-sous");
    expect(lineage?.root.name).toBe("lead");
    expect(lineage?.parent.name).toBe("inventaire-tui");
    expect(namesOf(lineage?.rows ?? [])).toEqual([
      ["inventaire-tui", 1],
      ["sous-sous", 2],
      ["schema-draft", 1],
    ]);
  });
});

describe("launchedByText", () => {
  const translate = ((key: string, params: Record<string, string>) =>
    `${key} ${params.name} ${params.time}`) as unknown as Parameters<typeof launchedByText>[3];

  it("names the parent alone when the start instant is unknown", () => {
    const inventaire = session("inventaire", "lead", { usage: null });
    expect(launchedByText([session("lead", ""), inventaire], inventaire, "fr", translate)).toBe(
      "lead",
    );
  });

  it("formats the parent and the start time when both are known", () => {
    const inventaire = session("inventaire", "lead", { usage: usageAt("2026-12-07T14:10:00Z") });
    expect(launchedByText([session("lead", ""), inventaire], inventaire, "fr", translate)).toMatch(
      /^subagents\.launchedBy lead \d{2}:\d{2}$/,
    );
  });

  it("is empty for a top-level session", () => {
    expect(launchedByText([session("lead", "")], session("lead", ""), "fr", translate)).toBe("");
  });
});

describe("subagentThread on the daemon clock", () => {
  const realStart = Date.parse("2026-12-07T14:10:00Z");
  const hour = 3_600_000;

  it("shows the real elapsed time when the daemon is an hour late", () => {
    const clock = new DaemonClock();
    clock.observe(realStart, realStart - hour, true);
    const sessions = [
      session("lead", ""),
      session("inventaire", "lead", { usage: usageAt(new Date(realStart - hour).toISOString()) }),
    ];
    const [entry] = subagentThread(sessions, "lead", clock.at(realStart + 5_000));
    expect(entry?.elapsedMilliseconds).toBe(5_000);
  });

  it("shows the real elapsed time when the daemon runs 30 s ahead", () => {
    const clock = new DaemonClock();
    clock.observe(realStart, realStart + 30_000, true);
    const sessions = [
      session("lead", ""),
      session("inventaire", "lead", {
        usage: usageAt(new Date(realStart + 30_000).toISOString()),
      }),
    ];
    const [entry] = subagentThread(sessions, "lead", clock.at(realStart + 1_000));
    expect(entry?.elapsedMilliseconds).toBe(1_000);
  });
});

describe("lineage running count", () => {
  it("counts the root when it runs, as the lineage footer of the maquette does", () => {
    const sessions = [
      session("lead", ""),
      session("inventaire", "lead"),
      session("schema", "lead"),
      session("revue", "lead", { status: "paused" }),
    ];
    const lineage = lineageOf(sessions, "inventaire");
    if (lineage === null) {
      throw new Error("no lineage");
    }
    expect(runningCountOf(lineage)).toBe(3);
  });
});

describe("rootOf", () => {
  const sessions = [
    session("lead", ""),
    session("inventaire", "lead"),
    session("sous-sous", "inventaire"),
    session("orphan", "closed-lead"),
  ];

  it("climbs from a nested sub-agent to the session that started it all", () => {
    expect(rootOf(sessions, "sous-sous")).toBe("lead");
  });

  it("is the session itself when nothing in the list launched it", () => {
    expect(rootOf(sessions, "lead")).toBe("lead");
    expect(rootOf(sessions, "orphan")).toBe("orphan");
  });
});

describe("subagent cost", () => {
  it("reports an unknown cost as null when the session has no usage", () => {
    const sessions = [session("lead", ""), session("sans-usage", "lead", { usage: null })];
    expect(subagentThread(sessions, "lead", now)[0]?.cost).toBeNull();
  });

  it("reports the recorded cost when usage is known", () => {
    const sessions = [session("lead", ""), session("avec-usage", "lead")];
    expect(subagentThread(sessions, "lead", now)[0]?.cost).toBe(0.31);
  });
});

describe("lastFlags", () => {
  it("marks the last child of each branch so the connector stops there", () => {
    const rows = [{ depth: 1 }, { depth: 2 }, { depth: 2 }, { depth: 1 }];
    expect(lastFlags(rows)).toEqual([false, false, true, true]);
  });

  it("marks a lone row as last", () => {
    expect(lastFlags([{ depth: 1 }])).toEqual([true]);
  });
});

describe("subagentIn", () => {
  const sessions = [
    session("lead", ""),
    session("tui", "lead"),
    session("relecture", "tui"),
    session("voisine", ""),
  ];

  it("finds a sub-agent at any depth", () => {
    expect(subagentIn(sessions, "lead", "tui")?.name).toBe("tui");
    expect(subagentIn(sessions, "lead", "relecture")?.name).toBe("relecture");
  });

  it.each(["lead", "voisine", "inconnue", ""])("opens no thread for %j", (name) => {
    expect(subagentIn(sessions, "lead", name)).toBeNull();
  });
});
