import type { Translate } from "../i18n";
import type { ThreadRow } from "../model/threads";
import { elapsedSince, elapsedText } from "../model/time";
import { threadWords } from "./status";

export interface LineageRowText {
  detail: string;
  trailing: string;
  stateLabel: string;
}

export function runningText(startedAt: number | null, now: number, t: Translate): string {
  return startedAt === null ? "" : elapsedText(elapsedSince(startedAt, now), t);
}

export function lineageRowText(
  { session, state }: Pick<ThreadRow, "session" | "state">,
  now: number,
  t: Translate,
): LineageRowText {
  const running = runningText(session.usage?.startedAt ?? null, now, t);
  const word = t(threadWords[state]);
  switch (state) {
    case "working":
      return { detail: session.activity ?? session.task, trailing: running, stateLabel: word };
    case "awaiting":
      return { detail: word, trailing: running, stateLabel: "" };
    case "ready":
      return { detail: t("salon.notStarted"), trailing: word, stateLabel: "" };
    default:
      return { detail: session.task, trailing: word, stateLabel: "" };
  }
}
