import type { Language, MessageKey, Translate } from "../i18n";
import { durationText } from "../model/time";

const ordinalKeys: Partial<Record<Intl.LDMLPluralRule, MessageKey>> = {
  one: "outage.ordinal.one",
  two: "outage.ordinal.two",
  few: "outage.ordinal.few",
};

export function ordinalSuffix(count: number, language: Language, t: Translate): string {
  const rule = new Intl.PluralRules(language, { type: "ordinal" }).select(count);
  return t(ordinalKeys[rule] ?? "outage.ordinal.other");
}

export function lostTimeText(lostMs: number | null, t: Translate): string | null {
  const seconds = Math.floor((lostMs ?? 0) / 1000);
  if (seconds < 1) {
    return null;
  }
  return t(seconds === 1 ? "outage.lostOne" : "outage.lost", {
    duration: durationText(seconds * 1000, t),
  });
}
