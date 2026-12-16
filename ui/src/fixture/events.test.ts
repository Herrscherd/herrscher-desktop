import { describe, expect, it } from "vitest";
import { decodeEventLine } from "../model/eventFrame";
import { emptyTranscript, foldEvent } from "../model/events";
import { fixtureEventLines, interleavedLines, salonTurns } from "./events";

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
  it("replays the Fil messages with their authors and texts", () => {
    const entries = transcriptOf("inventaire-tui").entries;
    expect(entries.map((entry) => [entry.kind, entry.kind === "user" ? entry.author : ""])).toEqual(
      [
        ["user", "Claude"],
        ["assistant", ""],
        ["user", "Shan"],
        ["assistant", ""],
      ],
    );
  });

  it("replays the Salon messages of the parent session", () => {
    const entries = transcriptOf("protocole-client").entries;
    expect(entries[0]).toMatchObject({ kind: "user", author: "Shan" });
  });

  it("sends nothing for a session the fixture does not know", () => {
    expect(fixtureEventLines(salonTurns, "inconnue")).toEqual([]);
  });

  it("interleaves the sessions in the delivery order", () => {
    expect(interleavedLines(salonTurns).map(([session]) => session)).toEqual([
      "protocole-client",
      "protocole-client",
      "inventaire-tui",
      "inventaire-tui",
      "schema-draft",
      "schema-draft",
      "inventaire-tui",
      "inventaire-tui",
      "inventaire-tui",
      "inventaire-tui",
      "protocole-client",
      "schema-draft",
    ]);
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
});
