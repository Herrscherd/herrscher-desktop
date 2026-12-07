import { describe, expect, it } from "vitest";
import {
  countByKind,
  type FleetRow,
  type FleetSignals,
  filterRows,
  fleetRows,
  fleetTotals,
  sortRows,
} from "./fleet";
import type { Overview, SessionInfo } from "./overview";
import type { Session, SessionUsage } from "./sessions";

const noon = new Date(2026, 11, 6, 12, 0, 0).getTime();

function usage(overrides: Partial<SessionUsage> = {}): SessionUsage {
  return {
    cost: 0,
    tokensIn: 0,
    tokensOut: 0,
    turns: 0,
    costCap: 0,
    tokenCap: 0,
    startedAt: noon,
    pausedReason: "",
    ...overrides,
  };
}

function session(name: string, overrides: Partial<Session> = {}): Session {
  return {
    name,
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: "",
    gateways: [],
    task: "",
    parent: "",
    usage: null,
    ...overrides,
  };
}

function overview(name: string, overrides: Partial<Overview> = {}): Overview {
  return { name, state: "idle", cost: 0, lastTs: null, ...overrides };
}

function info(name: string, overrides: Partial<SessionInfo> = {}): SessionInfo {
  return {
    name,
    model: "claude-opus-5-5",
    effort: "",
    project: "",
    dir: "",
    contextTokens: 0,
    contextWindow: 0,
    ...overrides,
  };
}

function signals(overrides: Partial<FleetSignals> = {}): FleetSignals {
  return { overviews: new Map(), infos: new Map(), awaiting: new Set(), ...overrides };
}

function row(name: string, overrides: Partial<FleetRow> = {}): FleetRow {
  return {
    name,
    title: name,
    project: "herrscher",
    agent: "claude",
    model: "",
    kind: "idle",
    cost: 0,
    turns: 0,
    activityAt: null,
    gateways: [],
    session: session(name),
    ...overrides,
  };
}

describe("fleetRows", () => {
  it("keeps top-level sessions and drops subagents", () => {
    const rows = fleetRows([session("lead"), session("helper", { parent: "lead" })], signals());
    expect(rows.map((item) => item.name)).toEqual(["lead"]);
  });

  it("classifies a running session awaiting approval as awaiting, even when it is working", () => {
    const rows = fleetRows(
      [session("alpha")],
      signals({
        overviews: new Map([["alpha", overview("alpha", { state: "working" })]]),
        awaiting: new Set(["alpha"]),
      }),
    );
    expect(rows[0]?.kind).toBe("awaiting");
  });

  it("classifies a running session whose overview is working as working", () => {
    const rows = fleetRows(
      [session("alpha")],
      signals({ overviews: new Map([["alpha", overview("alpha", { state: "working" })]]) }),
    );
    expect(rows[0]?.kind).toBe("working");
  });

  it("classifies paused and archived sessions by status", () => {
    const rows = fleetRows(
      [session("p", { status: "paused" }), session("a", { status: "archived" })],
      signals(),
    );
    expect(rows.map((item) => item.kind)).toEqual(["paused", "archived"]);
  });

  it("reads the model from session info and the title from the task", () => {
    const rows = fleetRows(
      [session("alpha", { task: "Refactor the parser" })],
      signals({ infos: new Map([["alpha", info("alpha", { model: "claude-sonnet-5-5" })]]) }),
    );
    expect(rows[0]).toMatchObject({ title: "Refactor the parser", model: "claude-sonnet-5-5" });
  });

  it("falls back to the session name when there is no task", () => {
    const rows = fleetRows([session("alpha")], signals());
    expect(rows[0]?.title).toBe("alpha");
  });

  it("prefers usage cost and turns, then falls back to the overview cost", () => {
    const rows = fleetRows(
      [
        session("billed", { usage: usage({ cost: 1.5, turns: 4 }) }),
        session("overviewed"),
        session("unknown"),
      ],
      signals({ overviews: new Map([["overviewed", overview("overviewed", { cost: 0.75 })]]) }),
    );
    expect(rows.map((item) => [item.cost, item.turns])).toEqual([
      [1.5, 4],
      [0.75, null],
      [null, null],
    ]);
  });

  it("takes the activity instant from the last overview timestamp", () => {
    const lastTs = noon - 60_000;
    const rows = fleetRows(
      [session("alpha", { usage: usage({ startedAt: noon - 3_600_000 }) })],
      signals({ overviews: new Map([["alpha", overview("alpha", { lastTs })]]) }),
    );
    expect(rows[0]?.activityAt).toBe(lastTs);
  });
});

describe("countByKind and fleetTotals", () => {
  const rows = [
    row("a", { kind: "working", cost: 2 }),
    row("b", { kind: "working", cost: null }),
    row("c", { kind: "awaiting", cost: 1.25 }),
    row("d", { kind: "archived", cost: 0.25 }),
  ];

  it("counts rows per kind and reports zero for absent kinds", () => {
    expect(countByKind(rows)).toEqual({
      archived: 1,
      paused: 0,
      awaiting: 1,
      working: 2,
      idle: 0,
    });
  });

  it("sums known costs and counts every row as a session", () => {
    expect(fleetTotals(rows)).toEqual({
      sessions: 4,
      byKind: { archived: 1, paused: 0, awaiting: 1, working: 2, idle: 0 },
      cost: 3.5,
    });
  });

  it("returns empty totals for an empty fleet", () => {
    expect(fleetTotals([])).toEqual({
      sessions: 0,
      byKind: { archived: 0, paused: 0, awaiting: 0, working: 0, idle: 0 },
      cost: 0,
    });
  });
});

describe("filterRows", () => {
  const rows = [
    row("alpha", {
      kind: "working",
      title: "Parser cleanup",
      session: session("alpha", { task: "Parser cleanup", project: "herrscher" }),
    }),
    row("beta", {
      kind: "awaiting",
      title: "Release notes",
      project: "vogt",
      session: session("beta", { task: "Release notes", project: "vogt" }),
    }),
    row("gamma", {
      kind: "archived",
      title: "Old spike",
      project: "vogt",
      session: session("gamma", { task: "Old spike", project: "vogt", status: "archived" }),
    }),
  ];

  it("keeps every row for the all filter with an empty query", () => {
    expect(filterRows(rows, "all", "").map((item) => item.name)).toEqual([
      "alpha",
      "beta",
      "gamma",
    ]);
  });

  it("keeps only the rows of the selected kind", () => {
    expect(filterRows(rows, "awaiting", "").map((item) => item.name)).toEqual(["beta"]);
  });

  it("applies the text query on top of the kind filter", () => {
    expect(filterRows(rows, "all", "vogt").map((item) => item.name)).toEqual(["beta", "gamma"]);
    expect(filterRows(rows, "archived", "parser")).toEqual([]);
  });
});

describe("sortRows", () => {
  const rows = [
    row("a", { title: "beta", kind: "paused", cost: 2, turns: null, activityAt: 300 }),
    row("b", { title: "alpha", kind: "awaiting", cost: null, turns: 5, activityAt: null }),
    row("c", { title: "gamma", kind: "working", cost: 1, turns: 1, activityAt: 100 }),
    row("d", { title: "delta", kind: "working", cost: 1, turns: 3, activityAt: 200 }),
  ];
  const names = (sorted: FleetRow[]) => sorted.map((item) => item.name);

  it("sorts by title in both directions", () => {
    expect(names(sortRows(rows, { key: "title", direction: "ascending" }))).toEqual([
      "b",
      "a",
      "d",
      "c",
    ]);
    expect(names(sortRows(rows, { key: "title", direction: "descending" }))).toEqual([
      "c",
      "d",
      "a",
      "b",
    ]);
  });

  it("orders kinds by urgency: awaiting, working, idle, paused, archived", () => {
    expect(names(sortRows(rows, { key: "kind", direction: "ascending" }))).toEqual([
      "b",
      "c",
      "d",
      "a",
    ]);
  });

  it("sorts cost descending and keeps unknown costs last in both directions", () => {
    expect(names(sortRows(rows, { key: "cost", direction: "descending" }))).toEqual([
      "a",
      "c",
      "d",
      "b",
    ]);
    expect(names(sortRows(rows, { key: "cost", direction: "ascending" }))).toEqual([
      "c",
      "d",
      "a",
      "b",
    ]);
  });

  it("keeps unknown turns and activity last in both directions", () => {
    expect(names(sortRows(rows, { key: "turns", direction: "ascending" }))).toEqual([
      "c",
      "d",
      "b",
      "a",
    ]);
    expect(names(sortRows(rows, { key: "turns", direction: "descending" }))).toEqual([
      "b",
      "d",
      "c",
      "a",
    ]);
    expect(names(sortRows(rows, { key: "activity", direction: "descending" }))).toEqual([
      "a",
      "d",
      "c",
      "b",
    ]);
  });

  it("keeps the original order for equal keys", () => {
    expect(names(sortRows(rows, { key: "project", direction: "ascending" }))).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("does not reorder the input array", () => {
    const before = names(rows);
    sortRows(rows, { key: "title", direction: "ascending" });
    expect(names(rows)).toEqual(before);
  });
});
