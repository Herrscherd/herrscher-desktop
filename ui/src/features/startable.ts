import type { FailureCode } from "../daemon";

const startableCodes: readonly FailureCode[] = [
  "daemon_unreachable",
  "service_refused",
  "service_silent",
];

export function canStartDaemon(code: FailureCode): boolean {
  return startableCodes.includes(code);
}
