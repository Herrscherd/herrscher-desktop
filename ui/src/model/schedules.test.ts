import { describe, expect, it } from "vitest";
import {
  linkSchedules,
  parseSchedules,
  type ScheduleRow,
  scheduleCadence,
  scheduleSessionName,
  scheduleTargetName,
} from "./schedules";

const list = JSON.stringify([
  {
    name: "veille",
    agent: "bot",
    task: "résume",
    every: "1h",
    lastRun: "2026-12-12T09:00:00Z",
    createdAt: "2026-12-01T00:00:00Z",
  },
  {
    name: "relecture",
    session: "fix-auth",
    task: "relis",
    cron: "0 9 * * 1-5",
    paused: true,
    createdAt: "2026-12-01T00:00:00Z",
  },
]);

function scheduleAt(index: number): ScheduleRow {
  const schedule = parseSchedules(list)?.[index];
  if (schedule === undefined) {
    throw new Error(`no schedule at ${index}`);
  }
  return schedule;
}

describe("parseSchedules", () => {
  it("reads the schedules the daemon lists as JSON", () => {
    expect(parseSchedules(list)).toEqual([
      { name: "veille", session: "", agent: "bot", every: "1h", cron: "", paused: false },
      {
        name: "relecture",
        session: "fix-auth",
        agent: "",
        every: "",
        cron: "0 9 * * 1-5",
        paused: true,
      },
    ]);
  });

  it("reads an empty list when the daemon has no schedule", () => {
    expect(parseSchedules("null")).toEqual([]);
    expect(parseSchedules("[]")).toEqual([]);
  });

  it("rejects a reply that is not a list", () => {
    expect(parseSchedules(JSON.stringify({ name: "veille" }))).toBeNull();
  });
});

describe("linking a schedule to its session", () => {
  const agentSchedule = scheduleAt(0);
  const sessionSchedule = scheduleAt(1);

  it("finds the session an agent schedule creates, named after the schedule", () => {
    expect(scheduleSessionName(agentSchedule)).toBe("schedule-veille");
  });

  it("finds the session a session schedule targets", () => {
    expect(scheduleSessionName(sessionSchedule)).toBe("fix-auth");
  });

  it("names the target and the cadence the schedule runs on", () => {
    expect(scheduleTargetName(agentSchedule)).toBe("bot");
    expect(scheduleTargetName(sessionSchedule)).toBe("fix-auth");
    expect(scheduleCadence(agentSchedule)).toBe("1h");
    expect(scheduleCadence(sessionSchedule)).toBe("0 9 * * 1-5");
  });
});

describe("linkSchedules", () => {
  const agentSchedule = scheduleAt(0);
  const sessionSchedule = scheduleAt(1);

  it("links each schedule to the live session it runs in", () => {
    const linked = linkSchedules(
      [agentSchedule, sessionSchedule],
      new Set(["schedule-veille", "fix-auth"]),
    );
    expect(linked.map((entry) => entry.session)).toEqual(["schedule-veille", "fix-auth"]);
  });

  it("leaves a schedule unlinked when its session is not in the fleet", () => {
    const linked = linkSchedules([agentSchedule, sessionSchedule], new Set(["fix-auth"]));
    expect(linked.map((entry) => entry.session)).toEqual([null, "fix-auth"]);
  });

  it("links nothing when no session is listed", () => {
    expect(linkSchedules([agentSchedule], new Set()).map((entry) => entry.session)).toEqual([null]);
  });
});
