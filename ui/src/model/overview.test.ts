import { describe, expect, it } from "vitest";
import {
  contextRatio,
  parseApprovals,
  parseOverview,
  parseSessionInfo,
  parseSpend,
  parseUsageInstant,
  sessionsAwaitingApproval,
} from "./overview";

describe("parseOverview", () => {
  it("reads state, cost and last activity per session", () => {
    const overviews = parseOverview(
      JSON.stringify([
        {
          name: "fix-auth",
          vendor: "claude",
          gateways: ["terminal"],
          host: "",
          branch: "",
          account: "",
          state: "working",
          cost: 0.42,
          last_ts: "2026-12-06T18:50:23Z",
          last_done_ts: "",
          last_text: "",
        },
      ]),
    );
    expect(overviews?.get("fix-auth")).toEqual({
      name: "fix-auth",
      state: "working",
      cost: 0.42,
      lastTs: Date.parse("2026-12-06T18:50:23Z"),
      vendor: "claude",
    });
  });

  it("reads the vendor the daemon gives for a session", () => {
    const overviews = parseOverview(
      JSON.stringify([{ name: "fix-auth", state: "working", cost: 0.42, vendor: "claude" }]),
    );
    expect(overviews?.get("fix-auth")?.vendor).toBe("claude");
  });

  it("skips rows whose state is not a known state instead of inventing one", () => {
    const overviews = parseOverview(
      JSON.stringify([
        { name: "a", state: "exploding", cost: 1, last_ts: "" },
        { name: "b", state: "idle", cost: 0, last_ts: "" },
      ]),
    );
    expect([...(overviews?.keys() ?? [])]).toEqual(["b"]);
  });

  it("rejects a reply that is not a list", () => {
    expect(parseOverview('{"name":"a"}')).toBeNull();
    expect(parseOverview("pas du json")).toBeNull();
  });

  it("leaves lastTs null when the daemon gives no timestamp", () => {
    expect(
      parseOverview(JSON.stringify([{ name: "a", state: "idle", cost: 0, last_ts: "" }]))?.get("a")
        ?.lastTs,
    ).toBeNull();
  });
});

describe("parseApprovals", () => {
  it("keeps the session each pending approval belongs to", () => {
    const approvals = parseApprovals(
      JSON.stringify([
        { id: "ap1", session: "fix-auth", tool: "Bash", subject: "rm -rf build", age: 4000000000 },
      ]),
    );
    expect(approvals).toEqual([
      { id: "ap1", session: "fix-auth", tool: "Bash", subject: "rm -rf build", ageMs: 4000 },
    ]);
  });

  it("returns an empty list when nothing awaits approval", () => {
    expect(parseApprovals("[]")).toEqual([]);
  });

  it("marks each session with a pending approval once", () => {
    const awaiting = sessionsAwaitingApproval([
      { id: "1", session: "fix-auth", tool: "Bash", subject: "", ageMs: 0 },
      { id: "2", session: "fix-auth", tool: "Edit", subject: "", ageMs: 0 },
    ]);
    expect([...awaiting]).toEqual(["fix-auth"]);
  });

  it("rejects a reply that is not a list", () => {
    expect(parseApprovals("{}")).toBeNull();
  });
});

describe("contextRatio", () => {
  it("is the share of the window the last turn occupied", () => {
    expect(
      contextRatio({
        name: "a",
        model: "",
        effort: "",
        project: "",
        dir: "",
        contextTokens: 410,
        contextWindow: 1000,
      }),
    ).toBeCloseTo(0.41, 10);
  });

  it("is unknown without a window, rather than dividing by zero", () => {
    expect(
      contextRatio({
        name: "a",
        model: "",
        effort: "",
        project: "",
        dir: "",
        contextTokens: 410,
        contextWindow: 0,
      }),
    ).toBeNull();
    expect(contextRatio(null)).toBeNull();
  });
});

describe("parseSessionInfo", () => {
  it("reads the model and the context occupancy the daemon reports", () => {
    const infos = parseSessionInfo(
      JSON.stringify([
        {
          Name: "fix-auth",
          Model: "claude-opus-5-5",
          Effort: "medium",
          Project: "herrscher",
          Dir: "/w/fix-auth",
          ContextTokens: 37548,
          ContextWindow: 1000000,
        },
      ]),
    );
    expect(infos?.get("fix-auth")).toEqual({
      name: "fix-auth",
      model: "claude-opus-5-5",
      effort: "medium",
      project: "herrscher",
      dir: "/w/fix-auth",
      contextTokens: 37548,
      contextWindow: 1000000,
    });
  });

  it("reads an absent context as zero rather than a guessed window", () => {
    const info = parseSessionInfo(JSON.stringify([{ Name: "a" }]))?.get("a");
    expect(info?.contextTokens).toBe(0);
    expect(info?.contextWindow).toBe(0);
  });
});

describe("parseUsageInstant", () => {
  it("reads the instant the usage snapshot was taken", () => {
    expect(parseUsageInstant('{"at":"2026-12-12T10:00:00Z"}')).toBe(
      Date.parse("2026-12-12T10:00:00Z"),
    );
  });

  it("returns null without a readable instant", () => {
    expect(parseUsageInstant('{"spend":{"cost":1}}')).toBeNull();
  });
});

describe("parseSpend", () => {
  it("reads the cost of the spend block of a usage reply", () => {
    expect(
      parseSpend(
        JSON.stringify({
          at: "x",
          range: "24h",
          spend: { cost: 4.25, sessions: 2, tokens: 9, buckets: [] },
          limits: {},
        }),
      ),
    ).toBe(4.25);
  });

  it("reads a zero spend as zero, not as absent", () => {
    expect(parseSpend('{"spend":{"cost":0}}')).toBe(0);
  });

  it("returns null when the spend block or its cost is missing or not a number", () => {
    expect(parseSpend('{"limits":{}}')).toBeNull();
    expect(parseSpend('{"spend":{}}')).toBeNull();
    expect(parseSpend('{"spend":{"cost":"4"}}')).toBeNull();
    expect(parseSpend("[]")).toBeNull();
    expect(parseSpend("nope")).toBeNull();
  });
});
