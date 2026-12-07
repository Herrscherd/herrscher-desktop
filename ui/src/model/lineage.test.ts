import { describe, expect, it } from "vitest";
import { lineageRows, lineageTone, parentChain, titleOf, topLevel } from "./lineage";
import type { Session } from "./sessions";

function session(name: string, parent: string, overrides: Partial<Session> = {}): Session {
  return {
    name,
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: `/w/${name}`,
    gateways: [],
    task: "",
    parent,
    usage: {
      cost: 0,
      tokensIn: 0,
      tokensOut: 0,
      turns: 0,
      costCap: 0,
      tokenCap: 0,
      startedAt: Date.parse("2026-12-07T14:03:00Z"),
      pausedReason: "",
    },
    ...overrides,
  };
}

function launchedAt(instant: string): Session["usage"] {
  return {
    cost: 0,
    tokensIn: 0,
    tokensOut: 0,
    turns: 0,
    costCap: 0,
    tokenCap: 0,
    startedAt: Date.parse(instant),
    pausedReason: "",
  };
}

function namesOf(rows: { session: Session; depth: number }[]): [string, number][] {
  return rows.map((row) => [row.session.name, row.depth]);
}

describe("lineageRows", () => {
  it("nests each sub-agent under its parent, deeper for each generation", () => {
    const sessions = [
      session("lead", ""),
      session("inventaire", "lead"),
      session("sous-sous", "inventaire"),
      session("schema", "lead"),
    ];
    expect(namesOf(lineageRows(sessions))).toEqual([
      ["inventaire", 1],
      ["sous-sous", 2],
      ["schema", 1],
    ]);
  });

  it("lists siblings oldest launch first, then by name", () => {
    const sessions = [
      session("lead", ""),
      session("alpha", "lead", { usage: launchedAt("2026-12-07T14:08:00Z") }),
      session("gamma", "lead", { usage: launchedAt("2026-12-07T14:03:00Z") }),
      session("beta", "lead", { usage: launchedAt("2026-12-07T14:03:00Z") }),
    ];
    expect(lineageRows(sessions).map((row) => row.session.name)).toEqual([
      "beta",
      "gamma",
      "alpha",
    ]);
  });

  it("lists the sub-agents of every top-level session, one root after the other", () => {
    const sessions = [
      session("premier", "", { usage: launchedAt("2026-12-07T14:01:00Z") }),
      session("second", "", { usage: launchedAt("2026-12-07T14:02:00Z") }),
      session("fils-premier", "premier"),
      session("fils-second", "second"),
    ];
    expect(namesOf(lineageRows(sessions))).toEqual([
      ["fils-premier", 1],
      ["fils-second", 1],
    ]);
  });

  it("never lists a top-level session as a row", () => {
    const sessions = [session("lead", ""), session("solo", "")];
    expect(lineageRows(sessions)).toEqual([]);
  });

  it("gives an orphan no row, since its parent is not in the list", () => {
    const sessions = [session("orphan", "closed-lead")];
    expect(lineageRows(sessions)).toEqual([]);
  });

  it("terminates on a parent cycle and lists each member once", () => {
    const sessions = [session("a", "b"), session("b", "a"), session("c", "a")];
    expect(namesOf(lineageRows(sessions))).toEqual([["c", 1]]);
  });

  it("terminates on a session that names itself as parent", () => {
    const sessions = [session("moi", "moi"), session("enfant", "moi")];
    expect(namesOf(lineageRows(sessions))).toEqual([["enfant", 1]]);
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

  it("stops on a cycle instead of looping", () => {
    const sessions = [session("a", "b"), session("b", "a")];
    expect(parentChain(sessions, "a").map((item) => item.name)).toEqual(["b"]);
  });

  it("is empty for a session that names itself as parent", () => {
    expect(parentChain([session("moi", "moi")], "moi")).toEqual([]);
  });
});

describe("lineageTone", () => {
  it("shows a running sub-agent in blue, a paused one in yellow and an archived one in grey", () => {
    expect(lineageTone("running")).toBe("info");
    expect(lineageTone("paused")).toBe("warn");
    expect(lineageTone("archived")).toBe("di");
  });
});

describe("titleOf", () => {
  it("prefers the task, and falls back to the session name", () => {
    expect(titleOf(session("revue", "", { task: "Relire le schéma" }))).toBe("Relire le schéma");
    expect(titleOf(session("revue", "", { task: "" }))).toBe("revue");
  });
});
