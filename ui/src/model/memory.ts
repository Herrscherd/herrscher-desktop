import type { Language, Translate } from "../i18n";
import type { HealthCheck, HealthSnapshot } from "./health";

const memoryGroup = "memory";

export function memoryBackends(snapshot: HealthSnapshot): HealthCheck[] {
  return snapshot.checks.filter((check) => check.group === memoryGroup);
}

export function injectedMemoryText(
  items: number | null,
  language: Language,
  t: Translate,
): string | null {
  if (items === null) {
    return null;
  }
  if (items === 0) {
    return t("memory.injected.none");
  }
  if (items === 1) {
    return t("memory.injected.one");
  }
  return t("memory.injected.other", { count: items.toLocaleString(language) });
}
