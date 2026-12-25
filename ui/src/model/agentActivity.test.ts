import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { activityLabel, agentActivity } from "./agentActivity";
import type { ScheduleRow } from "./schedules";

const french = translator("fr");

function schedule(patch: Partial<ScheduleRow> = {}): ScheduleRow {
  return {
    name: "veille",
    session: "",
    agent: "rin",
    every: "",
    cron: "0 8 * * *",
    paused: false,
    ...patch,
  };
}

function labelOf(
  tokens: Record<string, boolean>,
  sessions: number,
  schedules: readonly ScheduleRow[],
): string {
  return activityLabel(agentActivity({ name: "rin", tokens }, sessions, schedules), french);
}

describe("what an agent is busy with", () => {
  it("puts its sessions before its bot, and its bot before its schedule", () => {
    expect(labelOf({ discord: true }, 3, [schedule()])).toBe("3 sessions");
    expect(labelOf({ discord: true }, 0, [schedule()])).toBe("bot Discord");
    expect(labelOf({ discord: false }, 0, [schedule()])).toBe("chaque jour 8\u00a0h");
  });

  it("agrees the word with a single session", () => {
    expect(labelOf({}, 1, [])).toBe("1 session");
  });

  it("ignores a paused schedule and the schedule of another agent", () => {
    expect(labelOf({}, 0, [schedule({ paused: true }), schedule({ agent: "bob" })])).toBe(
      "0 sessions",
    );
  });

  it("writes the minutes when there are some and leaves another cadence as it is", () => {
    expect(labelOf({}, 0, [schedule({ cron: "5 18 * * *" })])).toBe(
      "chaque jour 18\u00a0h\u00a005",
    );
    expect(labelOf({}, 0, [schedule({ cron: "0 8 * * 1" })])).toBe("0 8 * * 1");
    expect(labelOf({}, 0, [schedule({ cron: "", every: "2h" })])).toBe("2h");
  });
});
