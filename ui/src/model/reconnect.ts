import type { FailureCode } from "../daemon";

const retryDelays = [2000, 4000, 8000, 16000] as const;

const longestRetryDelay = 30000;

export function retryDelay(attempt: number): number {
  const index = Math.max(0, Math.floor(attempt));
  return retryDelays[index] ?? longestRetryDelay;
}

const followRetryBaseMilliseconds = 2000;
const followRetryCapMilliseconds = 60000;
const followRetryJitterShare = 0.2;

export function followRetryDelay(failures: number, random: () => number): number {
  const attempt = Math.max(0, Math.floor(failures));
  const wait = Math.min(followRetryBaseMilliseconds * 2 ** attempt, followRetryCapMilliseconds);
  return Math.round(wait * (1 - followRetryJitterShare * random()));
}

const terminalFailureCodes: ReadonlySet<FailureCode> = new Set<FailureCode>([
  "protocol_unsupported",
  "bridge_rejected",
]);

export function retriesAutomatically(code: FailureCode): boolean {
  return !terminalFailureCodes.has(code);
}

export const startPolls = 10;

export const startPollInterval = 1000;
