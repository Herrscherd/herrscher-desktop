import type { Language, Translate } from "../i18n";
import { type HealthSnapshot, shortVendorNameOf } from "./health";
import type { Session } from "./sessions";
import { clockOfDay } from "./time";

export function principalNameOf(
  session: Session | null,
  snapshot: HealthSnapshot | null,
  t: Translate,
): string {
  return session === null || session.agent === ""
    ? t("session.noAgent")
    : shortVendorNameOf(snapshot, session.agent);
}

export function launcherNameOf(
  ancestors: readonly Session[],
  snapshot: HealthSnapshot | null,
  t: Translate,
): string {
  const parent = ancestors.at(-1) ?? null;
  return parent !== null && ancestors.length > 1
    ? parent.name
    : principalNameOf(parent, snapshot, t);
}

export function launchText(
  session: Session,
  launcher: string,
  language: Language,
  t: Translate,
): string {
  const startedAt = session.usage?.startedAt ?? null;
  return startedAt === null
    ? launcher
    : t("lineage.launchedAt", { agent: launcher, time: clockOfDay(startedAt, language) });
}
