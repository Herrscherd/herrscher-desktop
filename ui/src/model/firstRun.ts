import type { MessageKey } from "../i18n";
import type { FlagStorage } from "./focus";
import type { HealthCheck, HealthGroup, HealthSnapshot } from "./health";
import { normalizeSearch } from "./models";

export const firstRunSteps = ["daemon", "providers", "gateways", "forge", "project"] as const;
export type FirstRunStep = (typeof firstRunSteps)[number];

const stepGroups: Partial<Record<FirstRunStep, HealthGroup>> = {
  providers: "backends",
  gateways: "gateways",
  forge: "forge",
};

const daemonGroup: HealthGroup = "core";
const daemonName = "daemon";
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
  const group = stepGroups[step];
  if (group === undefined) {
    return [];
  }
  return snapshot.checks.filter((check) => check.group === group);
}

export interface ForgeFact {
  label: MessageKey;
  value: string;
  isDate: boolean;
}

export function forgeFacts(check: HealthCheck): ForgeFact[] {
  const forge = check.forge;
  if (forge === null) {
    return [];
  }
  const facts: ForgeFact[] = [];
  if (forge.login !== "") {
    facts.push({ label: "firstRun.forge.login", value: forge.login, isDate: false });
  }
  if (forge.repo !== "") {
    facts.push({ label: "firstRun.forge.repo", value: forge.repo, isDate: false });
  }
  if (forge.quota !== null) {
    facts.push({
      label: "firstRun.forge.quota",
      value: String(forge.quota.remaining),
      isDate: false,
    });
    if (forge.quota.reset !== "") {
      facts.push({ label: "firstRun.forge.reset", value: forge.quota.reset, isDate: true });
    }
  }
  return facts;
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

export function readyCount(checks: readonly HealthCheck[]): number {
  return checks.filter((check) => check.state === "ok").length;
}
