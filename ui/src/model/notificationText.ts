import type { Language, Translate } from "../i18n";
import type { TurnSummary } from "./eventFrame";
import { formatMemory } from "./format";
import type { ChecksRed, Notification, ProcessKilled, SkillPending } from "./notifications";
import { ageOf } from "./notifications";
import { clockOfDay, datedClock, elapsedSince, elapsedText } from "./time";

export function notificationTitle(item: Notification, t: Translate): string {
  switch (item.kind) {
    case "approval":
      return t("notifications.kind.approval");
    case "checksRed":
      return t("notifications.checksRed.title", { number: item.number });
    case "turnFinished":
      if (item.failed) {
        return t("notifications.turnFinished.failed");
      }
      return item.summary?.readyToPush === true
        ? t("notifications.turnFinished.readyToPush")
        : t("notifications.kind.turnFinished");
    case "pullRequestMerged":
      return t("notifications.pullRequestMerged.title", { number: item.number });
    case "processKilled":
      return t("notifications.processKilled.title");
    case "skillPending":
      return t("notifications.fleet.skillPending");
    case "alert":
      return t(item.title);
  }
}

export function notificationBody(item: Notification, language: Language, t: Translate): string {
  switch (item.kind) {
    case "approval":
      return codeOf(item.subject);
    case "checksRed":
      return checksRedBody(item, t);
    case "turnFinished":
      return item.summary === null ? "" : turnSummaryText(item.summary, t);
    case "pullRequestMerged":
      return item.title;
    case "processKilled":
      return processKilledBody(item, language, t);
    case "skillPending":
      return skillPendingBody(item, t);
    case "alert":
      return t(item.detail, item.params);
  }
}

function codeOf(source: string): string {
  return source === "" || source.includes("`") ? source : `\`${source}\``;
}

function checksRedBody({ test, platform, failed, total }: ChecksRed, t: Translate): string {
  const name = codeOf(test);
  const place =
    platform === ""
      ? t("notifications.checksRed.test", { test: name })
      : t("notifications.checksRed.testOn", { test: name, platform });
  const count =
    failed === null || total === null
      ? ""
      : t(failed === 1 ? "notifications.checksRed.count.one" : "notifications.checksRed.count", {
          failed,
          total,
        });
  if (test === "") {
    return count === "" ? t("notifications.checksRed.unnamed") : count;
  }
  return joined([place, count]);
}

function turnSummaryText({ files, tests, durationMs }: TurnSummary, t: Translate): string {
  return joined([
    files === null
      ? ""
      : t(
          files === 1 ? "notifications.turnFinished.files.one" : "notifications.turnFinished.files",
          {
            count: files,
          },
        ),
    tests === null ? "" : t(`notifications.turnFinished.tests.${tests}`),
    durationMs === null
      ? ""
      : t("notifications.turnFinished.duration", {
          duration: elapsedText(elapsedSince(0, durationMs), t),
        }),
  ]);
}

function processKilledBody(
  { command, host, limitBytes }: ProcessKilled,
  language: Language,
  t: Translate,
): string {
  const subject = command === "" ? t("notifications.processKilled.session") : codeOf(command);
  const reached =
    limitBytes === null
      ? t("notifications.processKilled.ceiling", { subject })
      : t("notifications.processKilled.limit", {
          subject,
          limit: formatMemory(language, limitBytes),
        });
  return host === "" ? reached : t("notifications.processKilled.on", { reached, host });
}

function skillPendingBody({ skill, sessions }: SkillPending, t: Translate): string {
  if (sessions === null) {
    return codeOf(skill);
  }
  const seen = t(
    sessions === 1 ? "notifications.skillPending.seen.one" : "notifications.skillPending.seen",
    { count: sessions },
  );
  return joined([codeOf(skill), seen]);
}

function joined(parts: readonly string[]): string {
  return parts.filter((part) => part !== "").join(", ");
}

export function notificationTime(
  item: Notification,
  now: number,
  language: Language,
  t: Translate,
): string {
  switch (ageOf(item, now)) {
    case "now":
      return elapsedText(elapsedSince(item.at, now), t);
    case "today":
      return clockOfDay(item.at, language);
    case "older":
      return datedClock(item.at, now, language, t);
  }
}
