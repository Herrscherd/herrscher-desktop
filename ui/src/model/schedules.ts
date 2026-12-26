import { family } from "../verbs/declare";
import { decodeJson, isRow, text } from "./wire";

export interface ScheduleRow {
  name: string;
  session: string;
  agent: string;
  every: string;
  cron: string;
  paused: boolean;
}

const noSchedulesReply = "null";

function parseScheduleRow(value: unknown): ScheduleRow | null {
  if (!isRow(value)) {
    return null;
  }
  const name = text(value, "name");
  if (name === "") {
    return null;
  }
  return {
    name,
    session: text(value, "session"),
    agent: text(value, "agent"),
    every: text(value, "every"),
    cron: text(value, "cron"),
    paused: value.paused === true,
  };
}

export function parseSchedules(json: string): ScheduleRow[] | null {
  if (json.trim() === noSchedulesReply) {
    return [];
  }
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  return decoded.map(parseScheduleRow).filter((row): row is ScheduleRow => row !== null);
}

export function scheduleSessionName(schedule: ScheduleRow): string {
  return schedule.session !== "" ? schedule.session : `schedule-${schedule.name}`;
}

export function scheduleCadence(schedule: ScheduleRow): string {
  return schedule.every !== "" ? schedule.every : schedule.cron;
}

export function scheduleTargetName(schedule: ScheduleRow): string {
  return schedule.session !== "" ? schedule.session : schedule.agent;
}

export interface LinkedSchedule {
  schedule: ScheduleRow;
  session: string | null;
}

export function linkSchedules(
  schedules: readonly ScheduleRow[],
  sessionNames: ReadonlySet<string>,
): LinkedSchedule[] {
  return schedules.map((schedule) => {
    const session = scheduleSessionName(schedule);
    return { schedule, session: sessionNames.has(session) ? session : null };
  });
}

export const scheduleListVerb = family("schedule").read("list", parseSchedules, { json: true });

export interface ScheduleDraft {
  name: string;
  task: string;
  kind: "every" | "cron";
  cadence: string;
  agent: string;
}

export function emptyScheduleDraft(): ScheduleDraft {
  return { name: "", task: "", kind: "every", cadence: "", agent: "" };
}

export function scheduleDraftReady(draft: ScheduleDraft): boolean {
  return [draft.name, draft.task, draft.cadence].every((field) => field.trim() !== "");
}

export function scheduleOfDraft(draft: ScheduleDraft) {
  const cadence = draft.cadence.trim();
  return {
    name: draft.name.trim(),
    task: draft.task.trim(),
    agent: draft.agent === "" ? undefined : draft.agent,
    ...(draft.kind === "every" ? { every: cadence } : { cron: cadence }),
  };
}
