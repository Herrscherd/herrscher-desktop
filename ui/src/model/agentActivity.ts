import type { Translate } from "../i18n";
import { gatewayLabel } from "./agentProfile";
import type { AgentOption } from "./agents";
import { type ScheduleRow, scheduleCadence } from "./schedules";

export type AgentActivity =
  | { kind: "sessions"; count: number }
  | { kind: "bot"; gateway: string }
  | { kind: "schedule"; schedule: ScheduleRow };

const everyDayAt = /^(\d{1,2}) (\d{1,2}) \* \* \*$/;

export function agentActivity(
  agent: Pick<AgentOption, "name" | "tokens">,
  sessionCount: number,
  schedules: readonly ScheduleRow[],
): AgentActivity {
  if (sessionCount > 0) {
    return { kind: "sessions", count: sessionCount };
  }
  const gateway = Object.keys(agent.tokens).find((kind) => agent.tokens[kind] === true);
  if (gateway !== undefined) {
    return { kind: "bot", gateway };
  }
  const schedule = schedules.find((row) => row.agent === agent.name && !row.paused);
  return schedule === undefined ? { kind: "sessions", count: 0 } : { kind: "schedule", schedule };
}

function cadenceLabel(schedule: ScheduleRow, t: Translate): string {
  const cadence = scheduleCadence(schedule);
  const daily = everyDayAt.exec(cadence);
  if (daily === null) {
    return cadence;
  }
  const [, minute = "", hour = ""] = daily;
  return Number(minute) === 0
    ? t("agents.activity.daily", { hour: Number(hour) })
    : t("agents.activity.dailyAt", { hour: Number(hour), minute: minute.padStart(2, "0") });
}

export function activityLabel(activity: AgentActivity, t: Translate): string {
  switch (activity.kind) {
    case "sessions":
      return t(activity.count === 1 ? "agents.sessionCount.one" : "agents.sessionCount.many", {
        count: activity.count,
      });
    case "bot":
      return t("agents.activity.bot", { gateway: gatewayLabel(activity.gateway) });
    case "schedule":
      return cadenceLabel(activity.schedule, t);
  }
}
