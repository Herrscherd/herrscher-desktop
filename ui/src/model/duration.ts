import type { Language, MessageKey, Translate } from "../i18n";

interface DurationUnit {
  seconds: number;
  one: MessageKey;
  other: MessageKey;
}

const durationUnits: readonly DurationUnit[] = [
  { seconds: 3600, one: "duration.hour.one", other: "duration.hour.other" },
  { seconds: 60, one: "duration.minute.one", other: "duration.minute.other" },
  { seconds: 1, one: "duration.second.one", other: "duration.second.other" },
];

export function formatDuration(totalSeconds: number, language: Language, t: Translate): string {
  const categories = new Intl.PluralRules(language);
  let remaining = Math.round(totalSeconds);
  const parts: string[] = [];
  for (const unit of durationUnits) {
    const count = Math.floor(remaining / unit.seconds);
    remaining -= count * unit.seconds;
    if (count > 0) {
      parts.push(t(categories.select(count) === "one" ? unit.one : unit.other, { count }));
    }
  }
  if (parts.length === 0) {
    return t("duration.second.other", { count: 0 });
  }
  return parts.join(" ");
}
