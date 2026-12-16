import type { FlagStorage } from "./focus";
import { checkReady, type HealthCheck, type HealthGroup, type HealthSnapshot } from "./health";
import { normalizeSearch } from "./models";
import { vendorHealthGroup } from "./vendors";

export const firstRunSteps = ["daemon", "providers", "project"] as const;
export type FirstRunStep = (typeof firstRunSteps)[number];

const stepGroups: Partial<Record<FirstRunStep, readonly HealthGroup[]>> = {
  providers: [vendorHealthGroup],
};

const daemonGroup: HealthGroup = "core";
const daemonName = "daemon";
const interfacesGroup: HealthGroup = "interfaces";
const seenKey = "herrscher.firstRunSeen";
const seenValue = "1";

export function firstRunStorage(): FlagStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function hasSeenFirstRun(storage: FlagStorage | null): boolean {
  try {
    return storage?.getItem(seenKey) === seenValue;
  } catch {
    return false;
  }
}

export function markFirstRunSeen(storage: FlagStorage | null): void {
  try {
    storage?.setItem(seenKey, seenValue);
  } catch {
    return;
  }
}

export function shouldOpenFirstRun(online: boolean, seen: boolean): boolean {
  return online && !seen;
}

export function neighbourStep(step: FirstRunStep, delta: -1 | 1): FirstRunStep {
  const index = firstRunSteps.indexOf(step);
  const next = Math.min(Math.max(index + delta, 0), firstRunSteps.length - 1);
  return firstRunSteps[next] ?? step;
}

export function checksForStep(snapshot: HealthSnapshot, step: FirstRunStep): HealthCheck[] {
  const groups = stepGroups[step];
  if (groups === undefined) {
    return [];
  }
  return snapshot.checks.filter((check) => groups.includes(check.group));
}

export function interfaceChecks(snapshot: HealthSnapshot): HealthCheck[] {
  return snapshot.checks.filter((check) => check.group === interfacesGroup);
}

export function daemonCheck(snapshot: HealthSnapshot): HealthCheck | null {
  return (
    snapshot.checks.find((check) => check.group === daemonGroup && check.name === daemonName) ??
    null
  );
}

export function searchChecks(checks: readonly HealthCheck[], query: string): HealthCheck[] {
  const needle = normalizeSearch(query.trim());
  if (needle === "") {
    return [...checks];
  }
  return checks.filter((check) =>
    [check.name, check.account].some((field) => normalizeSearch(field).includes(needle)),
  );
}

export interface StateCounts {
  detected: number;
  pending: number;
  off: number;
}

export function stateCounts(checks: readonly HealthCheck[]): StateCounts {
  return {
    detected: checks.filter((check) => checkReady(check.state)).length,
    pending: checks.filter((check) => check.state === "degraded" || check.state === "down").length,
    off: checks.filter((check) => check.state === "off").length,
  };
}
