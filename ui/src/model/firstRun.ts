import type { MessageKey, Translate } from "../i18n";
import type { FlagStorage } from "./focus";
import { checkReady, type HealthCheck, type HealthGroup, type HealthSnapshot } from "./health";
import { vendorHealthGroup } from "./vendors";

export const firstRunSteps = ["daemon", "providers", "gateways", "forge", "project"] as const;
export type FirstRunStep = (typeof firstRunSteps)[number];

const connectionGroups = {
  providers: vendorHealthGroup,
  gateways: "gateways",
  forge: "forge",
} as const satisfies Partial<Record<FirstRunStep, HealthGroup>>;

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

export function forgeChecks(snapshot: HealthSnapshot): HealthCheck[] {
  return snapshot.checks.filter((check) => check.group === connectionGroups.forge);
}

function stepDone(
  step: FirstRunStep,
  snapshot: HealthSnapshot | null,
  projectCount: number,
): boolean {
  if (step === "project") {
    return projectCount > 0;
  }
  if (step === "daemon") {
    return snapshot !== null;
  }
  const group = connectionGroups[step];
  return (
    snapshot?.checks.some((check) => check.group === group && checkReady(check.state)) ?? false
  );
}

export type StepState = "done" | "current" | "todo";

export function stepState(
  step: FirstRunStep,
  current: FirstRunStep,
  snapshot: HealthSnapshot | null,
  projectCount: number,
): StepState {
  if (step === current) {
    return "current";
  }
  return stepDone(step, snapshot, projectCount) ? "done" : "todo";
}

const stepHintKeys: Record<FirstRunStep, MessageKey> = {
  daemon: "firstRun.hints.daemon",
  providers: "firstRun.hints.providers",
  gateways: "firstRun.hints.gateways",
  forge: "firstRun.hints.forge",
  project: "firstRun.hints.project",
};

export function stepHint(
  step: FirstRunStep,
  snapshot: HealthSnapshot | null,
  t: Translate,
): string {
  const version = snapshot?.daemon.version ?? "";
  return step === "daemon" && version !== ""
    ? t("firstRun.hints.daemon.running", { version })
    : t(stepHintKeys[step]);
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

const interactiveTags = new Set(["BUTTON", "INPUT", "SELECT", "TEXTAREA", "A"]);
const interactiveRoles = '[role="dialog"], [role="button"], [role="switch"], [role="menu"]';

export interface FocusProbe {
  tagName: string;
  isContentEditable: boolean;
  closest(selector: string): unknown;
}

export function continuesOnEnter(focus: FocusProbe | null): boolean {
  if (focus === null) {
    return true;
  }
  if (interactiveTags.has(focus.tagName) || focus.isContentEditable) {
    return false;
  }
  return focus.closest(interactiveRoles) === null;
}
