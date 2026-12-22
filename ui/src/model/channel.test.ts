import { describe, expect, it } from "vitest";
import { type Arrivals, agentColorOf, agentInkOf, channelRows } from "./channel";
import { emptyTranscript, type Transcript } from "./events";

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

describe("agentColorOf", () => {
  it("gives the same colour to the same name", () => {
    expect(agentColorOf("schema-draft")).toBe(agentColorOf("schema-draft"));
  });

  it("writes the name in the readable shade of the avatar's colour", () => {
    for (const name of ["schema-draft", "reviewer", "tests", "docs", "api"]) {
      expect(agentInkOf(name)).toBe(agentColorOf(name).replace(")", "-soft)"));
    }
  });
});
