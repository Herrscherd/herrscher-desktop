import { describe, expect, it } from "vitest";
import {
  type Arrivals,
  agentPaints,
  channelRows,
  humanPaint,
  paintFor,
  principalPaint,
} from "./channel";
import { emptyTranscript, type Transcript } from "./events";
import { parseSessionListing, type Session } from "./sessions";

function sessionsOf(rows: { name: string; parent?: string; startedAt?: string }[]): Session[] {
  const wire = rows.map(({ name, parent, startedAt }) => ({
    id: name,
    incarnation: "1",
    name,
    agent: "claude",
    project: "herrscher",
    repo: "",
    status: "running",
    resumable: true,
    worktree: "",
    host: "",
    branch: "",
    account: "",
    gateways: [],
    ...(parent === undefined ? {} : { parent }),
    ...(startedAt === undefined ? {} : { usage: { started_at: startedAt } }),
  }));
  const listing = parseSessionListing(JSON.stringify(wire));
  expect(listing?.skipped).toBe(0);
  return listing?.sessions ?? [];
}

function transcriptOf(keys: string[]): Transcript {
  const transcript = emptyTranscript();
  transcript.entries = keys.map((key) => ({
    kind: "user",
    key,
    author: "Shan",
    text: key,
    at: null,
    origin: null,
    delegated: false,
    from: null,
    authorId: null,
  }));
  return transcript;
}

describe("channelRows", () => {
  it("orders rows by arrival across agents, not by agent", () => {
    const transcripts = {
      parent: transcriptOf(["1:0"]),
      child: transcriptOf(["2:0", "4:1"]),
      other: transcriptOf(["3:0"]),
    };
    const arrivals: Arrivals = {
      parent: { "1:0": 1 },
      child: { "2:0": 2, "4:1": 4 },
      other: { "3:0": 3 },
    };
    const rows = channelRows(["parent", "child", "other"], transcripts, arrivals);
    expect(rows.map((row) => row.entry.key)).toEqual(["1:0", "2:0", "3:0", "4:1"]);
    expect(rows.map((row) => row.name)).toEqual(["parent", "child", "other", "child"]);
  });

  it("orders rows by the instant of the daemon when histories arrive one after the other", () => {
    const datedTranscript = (instants: Record<string, number | null>): Transcript => {
      const transcript = transcriptOf(Object.keys(instants));
      transcript.entries = transcript.entries.map((entry) =>
        entry.kind === "user" ? { ...entry, at: instants[entry.key] ?? null } : entry,
      );
      return transcript;
    };
    const rows = channelRows(
      ["parent", "child"],
      {
        parent: datedTranscript({ "1:0": 1_000, "2:0": null, "3:0": 9_000 }),
        child: datedTranscript({ "1:0": 5_000 }),
      },
      { parent: { "1:0": 1, "2:0": 2, "3:0": 3 }, child: { "1:0": 4 } },
    );
    expect(rows.map((row) => `${row.name} ${row.entry.key}`)).toEqual([
      "parent 1:0",
      "parent 2:0",
      "child 1:0",
      "parent 3:0",
    ]);
  });

  it("keeps entries without an arrival number after the numbered ones", () => {
    const rows = channelRows(
      ["a", "b"],
      { a: transcriptOf(["9:0"]), b: transcriptOf(["1:0"]) },
      { b: { "1:0": 1 } },
    );
    expect(rows.map((row) => row.entry.key)).toEqual(["1:0", "9:0"]);
  });

  it("skips agents without a transcript", () => {
    expect(channelRows(["gone"], {}, {})).toEqual([]);
  });
});

describe("agentPaints", () => {
  const launch = (minute: number) => `2026-12-16T09:${String(minute).padStart(2, "0")}:00Z`;
  const sessions = sessionsOf([
    { name: "lead" },
    { name: "relecture", parent: "lead", startedAt: launch(9) },
    { name: "inventaire", parent: "lead", startedAt: launch(1) },
    { name: "schema", parent: "lead", startedAt: launch(5) },
    { name: "sous-schema", parent: "schema", startedAt: launch(7) },
    { name: "ailleurs", startedAt: launch(0) },
  ]);

  it("gives a colour to the sub-agents of the session only, the first launched first", () => {
    expect([...agentPaints(sessions, "lead").keys()]).toEqual([
      "inventaire",
      "schema",
      "sous-schema",
      "relecture",
    ]);
  });

  it("gives every sub-agent its own colour while the palette lasts", () => {
    const colors = [...agentPaints(sessions, "lead").values()].map((paint) => paint.color);
    expect(new Set(colors).size).toBe(colors.length);
  });

  it("keeps the colours already given when another sub-agent is launched", () => {
    const before = agentPaints(sessions, "lead");
    const after = agentPaints(
      [
        ...sessions,
        ...sessionsOf([{ name: "tests", parent: "inventaire", startedAt: launch(20) }]),
      ],
      "lead",
    );
    for (const [name, paint] of before) {
      expect(after.get(name)).toEqual(paint);
    }
  });

  it("starts the palette again once every colour is taken", () => {
    const crowd = sessionsOf([
      { name: "lead" },
      ...Array.from({ length: 6 }, (_, index) => ({
        name: `agent-${index}`,
        parent: "lead",
        startedAt: launch(index),
      })),
    ]);
    const paints = agentPaints(crowd, "lead");
    expect(paints.get("agent-5")).toEqual(paints.get("agent-0"));
  });

  it("keeps the colour of an agent for the agent, never for the lead or a person", () => {
    const paints = agentPaints(sessions, "lead");
    expect(paintFor(paints, { name: "schema", speaker: "agent" })).toEqual(paints.get("schema"));
    expect(paintFor(paints, { name: "schema", speaker: "principal" })).toEqual(principalPaint);
    expect(paintFor(paints, { name: "Shan", speaker: "human" })).toEqual(humanPaint);
    expect(paintFor(paints, { name: "schema", speaker: "human" })).toEqual(humanPaint);
  });
});
