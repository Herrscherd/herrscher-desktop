import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { Session, SessionUsage } from "../model/sessions";
import type { ThreadState } from "../model/threads";
import { lineageRowText } from "./lineageRowText";

const now = Date.parse("2026-12-16T14:08:00Z");
const session = {
  name: "tui",
  task: "lire le client",
  usage: { startedAt: now - 4 * 60_000 } as SessionUsage,
} as Session;

function textOf(state: ThreadState, overrides: Partial<Session> = {}) {
  return lineageRowText({ session: { ...session, ...overrides }, state }, now, translator("fr"));
}

describe("lineageRowText", () => {
  it("shows what a working sub-agent does and for how long", () => {
    expect(textOf("working", { activity: "lit web/" })).toEqual({
      detail: "lit web/",
      trailing: "4 min",
      stateLabel: "en cours",
    });
  });

  it("falls back to the task and invents no duration", () => {
    expect(textOf("working", { usage: null })).toMatchObject({
      detail: "lire le client",
      trailing: "",
    });
  });

  it.each([
    ["awaiting", "attend ton accord", "4 min"],
    ["ready", "pas encore lancé", "prêt"],
    ["done", "lire le client", "fini"],
  ] as const)("writes the state %s once", (state, detail, trailing) => {
    expect(textOf(state)).toEqual({ detail, trailing, stateLabel: "" });
  });
});
