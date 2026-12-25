import type { Language, Translate } from "../i18n";
import { clockOfDay, type Elapsed, elapsedSince, elapsedText } from "./time";

export type ActivityReading =
  | { kind: "none" }
  | { kind: "instant"; instant: number }
  | { kind: "elapsed"; elapsed: Elapsed };

export function activityReading(
  activityAt: number | null,
  daemonNow: number | null,
): ActivityReading {
  if (activityAt === null) {
    return { kind: "none" };
  }
  if (daemonNow === null) {
    return { kind: "instant", instant: activityAt };
  }
  return { kind: "elapsed", elapsed: elapsedSince(activityAt, daemonNow) };
}

export function isWithinTheHour(reading: ActivityReading): boolean {
  return (
    reading.kind === "elapsed" &&
    (reading.elapsed.unit === "seconds" || reading.elapsed.unit === "minutes")
  );
}

export function activityLabel(reading: ActivityReading, language: Language, t: Translate): string {
  switch (reading.kind) {
    case "none":
      return "";
    case "instant":
      return clockOfDay(reading.instant, language);
    case "elapsed":
      return elapsedText(reading.elapsed, t);
  }
}
