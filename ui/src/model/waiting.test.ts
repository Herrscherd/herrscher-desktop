import { describe, expect, it } from "vitest";
import { parseWaitingMessages, type WaitingMessage, waitingLines } from "./waiting";

function message(fields: Partial<WaitingMessage>): WaitingMessage {
  return { id: "q1", preview: "", text: null, attachments: 0, ...fields };
}

describe("parseWaitingMessages", () => {
  it("keeps the full text apart from the preview the daemon always gives", () => {
    const rows = [
      { id: "q1", preview: "court", attachments: 2 },
      { id: "q2", preview: "début…", text: "début et fin" },
    ];
    expect(parseWaitingMessages(JSON.stringify(rows))).toEqual([
      { id: "q1", preview: "court", text: null, attachments: 2 },
      { id: "q2", preview: "début…", text: "début et fin", attachments: 0 },
    ]);
  });

  it("refuses a listing with a row it cannot name", () => {
    expect(parseWaitingMessages(JSON.stringify([{ preview: "court" }]))).toBeNull();
  });
});

describe("waitingLines", () => {
  it("shows once a message both written here and listed by the daemon", () => {
    const lines = waitingLines([message({ preview: "ajoute un test" })], ["ajoute\nun  test"]);
    expect(lines).toEqual([
      { id: "q1", shown: "ajoute un test", text: "ajoute\nun  test", editable: true },
    ]);
  });

  it("finds the full text again behind a cut preview", () => {
    const [line] = waitingLines([message({ preview: "ajoute…" })], ["ajoute un test"]);
    expect(line).toMatchObject({ id: "q1", text: "ajoute un test", editable: true });
  });

  it("does not offer to edit a cut message whose full text is unknown", () => {
    const [line] = waitingLines([message({ preview: "ajoute…" })], []);
    expect(line).toMatchObject({ shown: "ajoute…", text: null, editable: false });
  });

  it("does not offer to edit a message whose files would be lost", () => {
    const [line] = waitingLines([message({ preview: "lis", text: "lis", attachments: 1 })], []);
    expect(line?.editable).toBe(false);
  });

  it("keeps a message written here that the daemon has not listed yet, without actions", () => {
    const lines = waitingLines([message({ preview: "un" })], ["un", "un", "deux"]);
    expect(lines.map(({ id, shown }) => [id, shown])).toEqual([
      ["q1", "un"],
      [null, "un"],
      [null, "deux"],
    ]);
    expect(lines.slice(1).every(({ editable }) => !editable)).toBe(true);
  });
});
