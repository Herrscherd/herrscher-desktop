import type { Translate } from "../i18n";
import type { Session } from "./sessions";
import { durationText } from "./time";

export function runningForText(
  { turnStartedAt }: Pick<Session, "turnStartedAt">,
  daemonNow: number | null,
  t: Translate,
): string | null {
  if (turnStartedAt === undefined || daemonNow === null) {
    return null;
  }
  return t("turn.runningFor", {
    duration: durationText(Math.max(0, daemonNow - turnStartedAt), t),
  });
}
