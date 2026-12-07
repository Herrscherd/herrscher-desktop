import type { MessageKey } from "../i18n";
import type { HealthCheck, HealthSnapshot } from "./health";
import type { Reading } from "./listing";

const memoryGroup = "memory";

export function memoryBackends(snapshot: HealthSnapshot): HealthCheck[] {
  return snapshot.checks.filter((check) => check.group === memoryGroup);
}

export function staleMemoryKey(
  daemonOnline: boolean,
  reading: Reading<HealthSnapshot> | null,
): MessageKey | null {
  return reading?.ok === true && !daemonOnline ? "memory.stale" : null;
}
