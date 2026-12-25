import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { accountLimits } from "./accountLimits.testing";
import {
  activeRows,
  approvalAgeText,
  awaitingAgeText,
  costText,
  countByKind,
  type FleetRow,
  type FleetSignals,
  filterRows,
  fleetRows,
  fleetSurfacesOf,
  fleetTotals,
  gatewayStrip,
  grantedText,
  inSidebarOrder,
  oldestWaitText,
  quotaHintOf,
  rowModelText,
  sortRows,
  spendText,
  surfaceKey,
  surfaceRows,
  toggleSort,
  type UsageQuota,
  usageQuotaOf,
} from "./fleet";
import { sessionsOnHost } from "./hosts";
import type { ModelOption } from "./models";
import type { Approval, Overview, SessionInfo } from "./overview";
import type { AccountLimits } from "./providers";
import type { Session, SessionUsage } from "./sessions";

const english = translator("en");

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
    toolCalls: 0,
    messages: 0,
    lastTurnMs: 0,
    lastReply: "",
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
    host: "",
    branch: "",
    account: "",
    task: "",
    title: "",
    brief: "",
    parent: "",
    previousAgents: [],
    toolAccess: null,
    pullRequest: null,
    issue: null,
    usage: null,
    ...overrides,
  };
}

function overview(name: string, overrides: Partial<Overview> = {}): Overview {
  return {
    name,
    state: "idle",
    cost: 0,
    lastTs: null,
    vendor: null,
    incomplete: false,
    title: "",
    ...overrides,
  };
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
    title: "",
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
    vendor: null,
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

  it("classifies a paused session by its status", () => {
    const rows = fleetRows([session("p", { status: "paused" })], signals());
    expect(rows.map((item) => item.kind)).toEqual(["paused"]);
  });

  it("leaves archived sessions out of the rows, the totals and the host counts", () => {
    const rows = fleetRows(
      [
        session("open", { host: "build1" }),
        session("done", { host: "build1", status: "archived" }),
        session("helper", { host: "build1", parent: "done" }),
      ],
      signals(),
    );
    const hosts = rows.map((item) => item.session.host);
    expect(rows.map((item) => item.name)).toEqual(["open"]);
    expect(fleetTotals(rows).sessions).toBe(1);
    expect(sessionsOnHost({ name: "build1", local: false }, hosts)).toBe(1);
  });

  it("reads the model from session info and the title from the task", () => {
    const rows = fleetRows(
      [session("alpha", { task: "Refactor the parser" })],
      signals({ infos: new Map([["alpha", info("alpha", { model: "claude-sonnet-5-5" })]]) }),
    );
    expect(rows[0]).toMatchObject({ title: "Refactor the parser", model: "claude-sonnet-5-5" });
  });

  it("titles the row with the daemon title ahead of the task", () => {
    const rows = fleetRows(
      [session("alpha", { task: "Refactor the parser", title: "Parser refactor" })],
      signals(),
    );
    expect(rows[0]?.title).toBe("Parser refactor");
  });

  it("falls back to the session name when there is no task", () => {
    const rows = fleetRows([session("alpha")], signals());
    expect(rows[0]?.title).toBe("alpha");
  });

  it("keeps a session whose transcript was read in part, with its status and cost unknown", () => {
    const rows = fleetRows(
      [session("long-run")],
      signals({
        overviews: new Map([
          ["long-run", overview("long-run", { state: "unknown", cost: null, incomplete: true })],
        ]),
      }),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "unknown", cost: null });
    expect(filterRows(rows, "all", "")).toHaveLength(1);
  });

  it("gives an incomplete session no activity instant, not even its start time", () => {
    const rows = fleetRows(
      [session("long-run", { usage: usage({ startedAt: noon }) })],
      signals({
        overviews: new Map([
          [
            "long-run",
            overview("long-run", {
              state: "unknown",
              cost: null,
              lastTs: null,
              incomplete: true,
            }),
          ],
        ]),
      }),
    );
    expect(rows[0]?.activityAt).toBeNull();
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

describe("surfaceRows", () => {
  const rows = fleetRows(
    [
      session("alpha"),
      session("beta", { gateways: ["discord"] }),
      session("gamma", { gateways: ["telegram"] }),
    ],
    signals(),
  );

  it("keeps every session for the all segment", () => {
    expect(surfaceRows(rows, { kind: "all" }).map((item) => item.name)).toEqual([
      "alpha",
      "beta",
      "gamma",
    ]);
  });

  it("keeps the sessions with no gateway for the app segment", () => {
    expect(surfaceRows(rows, { kind: "app" }).map((item) => item.name)).toEqual(["alpha"]);
  });

  it("keeps the sessions a schedule runs in for the schedules segment", () => {
    expect(
      surfaceRows(rows, { kind: "schedules" }, new Set(["beta", "gamma"])).map((item) => item.name),
    ).toEqual(["beta", "gamma"]);
    expect(surfaceRows(rows, { kind: "schedules" }).map((item) => item.name)).toEqual([]);
  });

  it("keeps the sessions that follow the named gateway", () => {
    expect(
      surfaceRows(rows, { kind: "gateway", name: "discord" }).map((item) => item.name),
    ).toEqual(["beta"]);
    expect(
      surfaceRows(rows, { kind: "gateway", name: "telegram" }).map((item) => item.name),
    ).toEqual(["gamma"]);
  });

  it("keeps no session for a gateway no session runs in", () => {
    expect(surfaceRows(rows, { kind: "gateway", name: "slack" })).toEqual([]);
  });
});

describe("fleetSurfacesOf", () => {
  const surfaceNames = (surfaces: ReturnType<typeof fleetSurfacesOf>) =>
    surfaces.map((surface) => (surface.kind === "gateway" ? surface.name : surface.kind));

  it("lists the app and schedules segments around the gateways, sorted and without duplicates", () => {
    const rows = fleetRows(
      [
        session("alpha", { gateways: ["telegram", "discord"] }),
        session("beta", { gateways: ["discord"] }),
        session("gamma", { gateways: ["telegram"] }),
      ],
      signals(),
    );
    expect(surfaceNames(fleetSurfacesOf(rows, []))).toEqual([
      "all",
      "app",
      "discord",
      "telegram",
      "schedules",
    ]);
  });

  it("lists a configured gateway that no session runs in yet", () => {
    const rows = fleetRows([session("alpha")], signals());
    expect(surfaceNames(fleetSurfacesOf(rows, ["telegram", "discord"]))).toEqual([
      "all",
      "app",
      "discord",
      "telegram",
      "schedules",
    ]);
  });

  it("keeps a gateway named app apart from the app segment", () => {
    const rows = fleetRows([session("alpha", { gateways: ["app"] })], signals());
    const surfaces = fleetSurfacesOf(rows, []);
    expect(surfaces).toEqual([
      { kind: "all" },
      { kind: "app" },
      { kind: "gateway", name: "app" },
      { kind: "schedules" },
    ]);
    expect(surfaceRows(rows, { kind: "app" })).toEqual([]);
    expect(surfaceRows(rows, { kind: "gateway", name: "app" }).map((row) => row.name)).toEqual([
      "alpha",
    ]);
  });

  it("gives each surface a key no other surface shares", () => {
    const keys = fleetSurfacesOf([], ["app"]).map(surfaceKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("usageQuotaOf", () => {
  const limit = (usedPercent: number, window: "weekly" | "five-hour") => ({
    window,
    scope: window,
    usedPercent,
    resetsAt: "",
  });

  it("returns the most used window across the accounts the daemon reports, whatever the vendor", () => {
    const accounts: AccountLimits[] = [
      accountLimits({
        vendor: "claude",
        account: "Personnel",
        status: "ready",
        limits: [limit(62, "weekly"), limit(20, "five-hour")],
      }),
      accountLimits({
        vendor: "codex",
        account: "Work",
        status: "ready",
        limits: [limit(95, "weekly")],
      }),
    ];
    expect(usageQuotaOf(accounts)).toEqual({
      vendor: "codex",
      usedPercent: 95,
      account: "Work",
      window: "weekly",
    });
  });

  it("reads the quota of a vendor the app has never named", () => {
    const accounts: AccountLimits[] = [
      accountLimits({
        vendor: "mistral",
        account: "Labo",
        status: "ready",
        limits: [limit(41, "five-hour")],
      }),
    ];
    expect(usageQuotaOf(accounts)).toEqual({
      vendor: "mistral",
      usedPercent: 41,
      account: "Labo",
      window: "five-hour",
    });
  });

  it("breaks a tie on the account name, whatever the order of the accounts", () => {
    const personal = accountLimits({
      vendor: "claude",
      account: "Personnel",
      status: "ready",
      limits: [limit(50, "weekly")],
    });
    const work = accountLimits({
      vendor: "claude",
      account: "Travail",
      status: "ready",
      limits: [limit(50, "weekly")],
    });
    const expected = { vendor: "claude", usedPercent: 50, account: "Personnel", window: "weekly" };
    expect(usageQuotaOf([work, personal])).toEqual(expected);
    expect(usageQuotaOf([personal, work])).toEqual(expected);
  });

  it("is null without an account that reports a window", () => {
    expect(usageQuotaOf([])).toBeNull();
    expect(
      usageQuotaOf([accountLimits({ vendor: "claude", account: "Personnel", status: "failed" })]),
    ).toBeNull();
  });
});

describe("countByKind and fleetTotals", () => {
  const rows = [
    row("a", { kind: "working" }),
    row("b", { kind: "working" }),
    row("c", { kind: "awaiting" }),
    row("d", { kind: "paused" }),
  ];

  it("counts rows per kind and reports zero for absent kinds", () => {
    expect(countByKind(rows)).toEqual({
      archived: 0,
      paused: 1,
      awaiting: 1,
      working: 2,
      unknown: 0,
      idle: 0,
    });
  });

  it("counts every row as a session", () => {
    expect(fleetTotals(rows)).toEqual({
      sessions: 4,
      byKind: { archived: 0, paused: 1, awaiting: 1, working: 2, unknown: 0, idle: 0 },
    });
  });

  it("returns empty totals for an empty fleet", () => {
    expect(fleetTotals([])).toEqual({
      sessions: 0,
      byKind: { archived: 0, paused: 0, awaiting: 0, working: 0, unknown: 0, idle: 0 },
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
      kind: "paused",
      title: "Old spike",
      project: "vogt",
      session: session("gamma", { task: "Old spike", project: "vogt", status: "paused" }),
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
    expect(filterRows(rows, "paused", "parser")).toEqual([]);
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

  it("orders kinds by urgency: awaiting, working, idle, paused", () => {
    const mixed = [
      row("paused", { kind: "paused" }),
      row("working", { kind: "working" }),
      row("idle", { kind: "idle" }),
      row("awaiting", { kind: "awaiting" }),
    ];
    expect(names(sortRows(mixed, { key: "kind", direction: "ascending" }))).toEqual([
      "awaiting",
      "working",
      "idle",
      "paused",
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

  it("keeps the given order without a sort", () => {
    expect(names(sortRows(rows, null))).toEqual(["a", "b", "c", "d"]);
  });

  it("does not reorder the input array", () => {
    const before = names(rows);
    sortRows(rows, { key: "title", direction: "ascending" });
    expect(names(rows)).toEqual(before);
  });
});

describe("toggleSort", () => {
  it("starts a new column ascending", () => {
    expect(toggleSort({ key: "activity", direction: "descending" }, "title")).toEqual({
      key: "title",
      direction: "ascending",
    });
  });

  it("flips the direction when the same column is chosen again", () => {
    expect(toggleSort({ key: "title", direction: "ascending" }, "title")).toEqual({
      key: "title",
      direction: "descending",
    });
  });

  it("goes back to the sidebar order on the third choice", () => {
    expect(toggleSort({ key: "title", direction: "descending" }, "title")).toBeNull();
    expect(toggleSort(null, "title")).toEqual({ key: "title", direction: "ascending" });
  });
});

describe("cell and summary texts", () => {
  const now = new Date(2026, 11, 7, 12, 0).getTime();

  it("writes a known cost in the language and leaves an unknown cost blank", () => {
    expect(costText(row("billed", { cost: 1.5 }), english)).toBe("$1.50");
    expect(costText(row("idle-without-cost", { cost: null }), english)).toBe("");
  });

  it("writes an unknown cost of an incomplete reading as unknown, never as zero", () => {
    expect(costText(row("long-run", { kind: "unknown", cost: null }), english)).toBe("Unknown");
    expect(costText(row("long-run", { kind: "unknown", cost: null }), translator("fr"))).toBe(
      "Inconnu",
    );
  });

  it("writes how long the oldest approval of a session has waited, from local instants only", () => {
    const approvals: Approval[] = [
      { id: "a", session: "recent", tool: "Bash", subject: "", ageMs: 40_000 },
    ];
    expect(awaitingAgeText("recent", approvals, now, now, english)).toBe("40 s");
    expect(awaitingAgeText("other", approvals, now, now, english)).toBe("");
  });

  it("shows the 24-hour spend, or the unknown label when the daemon gave none", () => {
    expect(spendText(2.5, english)).toBe("$2.50");
    expect(spendText(null, english)).toBe("Spend unavailable");
  });

  it("names the wait of the oldest approval from its age at the last read", () => {
    const readAt = now;
    const approvals: Approval[] = [
      { id: "fresh", session: "a", tool: "bash", subject: "", ageMs: 60_000 },
      { id: "stale", session: "b", tool: "bash", subject: "", ageMs: 4 * 60_000 },
    ];
    expect(oldestWaitText(approvals, readAt, readAt + 30_000, english)).toBe("oldest 4 min");
    expect(oldestWaitText([], readAt, readAt, english)).toBeNull();
  });

  it("writes the age of one approval, to the second at first", () => {
    const approval: Approval = { id: "a", session: "a", tool: "Bash", subject: "", ageMs: 40_000 };
    expect(approvalAgeText(approval, now, now, english)).toBe("40 s");
    expect(approvalAgeText(approval, now, now + 200_000, english)).toBe("4 min");
  });

  it("writes the approvals granted today, with the remote ones only when the daemon counts them", () => {
    const french = translator("fr");
    expect(grantedText({ total: 14, remote: 7 }, french)).toBe(
      "14 accords aujourd’hui, 7 à distance",
    );
    expect(grantedText({ total: 14, remote: null }, french)).toBe("14 accords aujourd’hui");
    expect(grantedText(null, french)).toBeNull();
  });
});

describe("inSidebarOrder and activeRows", () => {
  it("lists the pinned sessions first, as the sidebar does", () => {
    const sessions = [session("a"), session("b", { status: "archived" }), session("c")];
    expect(inSidebarOrder(sessions, new Set(["c"])).map((item) => item.name)).toEqual([
      "c",
      "a",
      "b",
    ]);
  });

  it("holds a session waiting for an approval as active, after the working ones", () => {
    const rows = [
      row("c", { kind: "awaiting" }),
      row("b", { kind: "idle" }),
      row("a", { kind: "working" }),
      row("d", { kind: "paused" }),
    ];
    expect(activeRows(rows).map((item) => item.name)).toEqual(["a", "c"]);
  });
});

describe("gatewayStrip", () => {
  it("shows every gateway icon up to three", () => {
    expect(gatewayStrip([])).toEqual({ shown: [], hidden: 0 });
    expect(gatewayStrip(["discord"])).toEqual({ shown: ["discord"], hidden: 0 });
    expect(gatewayStrip(["discord", "irc", "mail"])).toEqual({
      shown: ["discord", "irc", "mail"],
      hidden: 0,
    });
  });

  it("keeps two icons and counts the rest beyond three", () => {
    expect(gatewayStrip(["discord", "irc", "mail", "slack"])).toEqual({
      shown: ["discord", "irc"],
      hidden: 2,
    });
    expect(gatewayStrip(["a", "b", "c", "d", "e", "f"])).toEqual({ shown: ["a", "b"], hidden: 4 });
  });
});

describe("model and quota texts", () => {
  const names = (kind: string) => `<${kind}>`;
  const models: ModelOption[] = [
    {
      id: "claude-opus-5-5",
      label: "Opus 5.5",
      vendor: "claude",
      gateway: false,
      contextWindow: 0,
      efforts: [],
    },
  ];

  it.each([
    ["claude", "claude-opus-5-5", "Opus 5.5"],
    ["claude", "opus-6", "opus-6"],
    ["claude", "", "<claude>"],
    [null, "opus-5", "opus-5"],
    [null, "", ""],
  ])("shows vendor %s and model %j by its short name", (vendor, model, shown) => {
    expect(rowModelText(row("a", { vendor, model }), models, names, english)).toBe(shown);
  });

  it("says a session runs without an agent when it has neither model nor agent", () => {
    const text = rowModelText(row("a", { agent: "", vendor: null }), models, names, english);
    expect(text).toBe(english("session.noAgent"));
  });

  it("names the account and the window of a quota, without a stray separator", () => {
    const quota: UsageQuota = {
      vendor: "codex",
      usedPercent: 40,
      account: "work",
      window: "weekly",
    };
    const week = english("fleet.window.weekly");
    expect(quotaHintOf(quota, english)).toBe(`work, ${week}`);
    expect(quotaHintOf({ ...quota, account: "" }, english)).toBe(week);
  });
});
