import { describe, expect, it } from "vitest";
import { decodeEventLine } from "../model/eventFrame";
import { emptyTranscript, foldEvent } from "../model/events";
import { type FixtureFrame, fixtureEventLines, interleavedLines, salonTurns } from "./events";

function transcriptOf(session: string) {
  const transcript = emptyTranscript();
  for (const line of fixtureEventLines(salonTurns, session)) {
    const decoded = decodeEventLine(line);
    if (decoded.kind !== "frame") {
      throw new Error(`frame refusée : ${line}`);
    }
    foldEvent(transcript, decoded.frame, null);
  }
  return transcript;
}

describe("fixtureEventLines", () => {
  it("replays the messages of a thread with their authors", () => {
    const entries = transcriptOf("inventaire-tui").entries;
    expect(entries.map((entry) => [entry.kind, entry.kind === "user" ? entry.author : ""])).toEqual(
      [
        ["user", "handoff"],
        ["assistant", ""],
        ["user", "schema-draft"],
        ["assistant", ""],
      ],
    );
  });

  it("leaves the command waiting for an approval open", () => {
    expect(transcriptOf("schema-draft").entries.at(-1)).toMatchObject({
      kind: "tool",
      tool: "Bash",
      state: "started",
    });
  });

  it("sends nothing for a session the fixture does not know", () => {
    expect(fixtureEventLines(salonTurns, "inconnue")).toEqual([]);
  });

  it("delivers the frames of every session in the order they were sent", () => {
    const sentAt = interleavedLines(salonTurns).map(([, line]) => JSON.parse(line).at_ms);
    expect(sentAt).toEqual([...sentAt].sort((left, right) => left - right));
  });

  it("keeps an undated frame right behind the dated one it follows", () => {
    const delivered = interleavedLines({
      first: [{ t: "chunk", text: "a", at_ms: 20 }, { t: "reply" }],
      second: [
        { t: "chunk", text: "b", at_ms: 10 },
        { t: "chunk", text: "c", at_ms: 30 },
      ],
    });
    expect(delivered.map(([session]) => session)).toEqual(["second", "first", "first", "second"]);
  });

  it("delivers every frame once, keeping each session in its own order", () => {
    const delivered = interleavedLines(salonTurns);
    const sessions = Object.keys(salonTurns);
    const total = sessions.reduce(
      (sum, session) => sum + fixtureEventLines(salonTurns, session).length,
      0,
    );
    expect(delivered).toHaveLength(total);
    for (const session of sessions) {
      const lines = delivered.filter(([name]) => name === session).map(([, line]) => line);
      expect(lines).toEqual(fixtureEventLines(salonTurns, session));
    }
  });

  it("delivers a session the delivery order does not list, memory count included", () => {
    const turns: Record<string, FixtureFrame[]> = {
      "refonte-api": [
        { t: "human", who: "Shan", text: "Résume le protocole client.", attachments: [] },
        {
          t: "reply",
          text: "",
          done: true,
          outcome: "",
          cost: 1.84,
          injected: [
            { part: "skills", tokens: 40, items: 5 },
            { part: "memory", tokens: 2100, items: 12 },
          ],
        },
      ],
    };
    const delivered = interleavedLines(turns);
    expect(delivered).toEqual(
      fixtureEventLines(turns, "refonte-api").map((line) => ["refonte-api", line]),
    );
    const transcript = emptyTranscript();
    for (const [, line] of delivered) {
      const decoded = decodeEventLine(line);
      if (decoded.kind !== "frame") {
        throw new Error(`frame refusée : ${line}`);
      }
      foldEvent(transcript, decoded.frame, null);
    }
    expect(transcript.memoryItems).toBe(12);
  });
});
