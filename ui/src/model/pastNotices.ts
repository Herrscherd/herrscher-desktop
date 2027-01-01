import type { CommandOutcome } from "../daemon";
import { family } from "../verbs/declare";
import { type TurnSummary, turnSummaryOf } from "./eventFrame";
import { type Notice, noticeOfRow } from "./health";
import {
  fleetNoticeNotificationOf,
  type Notification,
  noticeNotificationOf,
  pastTurnOf,
} from "./notifications";
import { decodeRows, instant, type Row, text } from "./wire";

export interface PastAnnouncement {
  session: string;
  at: number;
  notice: Notice | null;
  summary: TurnSummary | null;
}

function announcementOf(row: Row): PastAnnouncement | null {
  const at = instant(row, "at");
  const notice = noticeOfRow(row.notice);
  const summary = turnSummaryOf(row.summary);
  if (at === null || (notice === null && summary === null)) {
    return null;
  }
  return { session: text(row, "session"), at, notice, summary };
}

export function parsePastAnnouncements(json: string): PastAnnouncement[] | null {
  return decodeRows(json, announcementOf);
}

export const noticeListVerb = family("notice").read("list", parsePastAnnouncements, {
  json: true,
});

export function pastAnnouncementsOf(outcome: CommandOutcome): PastAnnouncement[] | null {
  if (!outcome.ok || outcome.reply.kind === "refused") {
    return null;
  }
  return parsePastAnnouncements(outcome.reply.text);
}

export function pastNotificationsOf(announcements: readonly PastAnnouncement[]): Notification[] {
  return announcements.flatMap((announcement) => {
    const tag = `past:${announcement.at}`;
    if (announcement.notice !== null) {
      const { code, args } = announcement.notice;
      const seq = `${tag}:${code}:${args.map((arg) => arg.value).join("|")}`;
      const item =
        announcement.session === ""
          ? fleetNoticeNotificationOf(seq, announcement.notice, announcement.at)
          : noticeNotificationOf(announcement.session, seq, announcement.notice, announcement.at);
      return item === null ? [] : [item];
    }
    return announcement.summary === null
      ? []
      : [pastTurnOf(announcement.session, announcement.at, announcement.summary)];
  });
}
