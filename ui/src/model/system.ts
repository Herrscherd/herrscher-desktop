import type { FailureCode } from "../daemon";
import type { Translate } from "../i18n";
import {
  type HealthCheck,
  type HealthGroup,
  type HealthSnapshot,
  type HealthState,
  healthGroups,
  type Notice,
  noticeLook,
} from "./health";
import type { SignalFault } from "./signals";

export interface SystemGroup {
  group: HealthGroup;
  checks: HealthCheck[];
  summary: HealthState;
}

const severity: Record<HealthState, number> = { down: 3, degraded: 2, ok: 1, off: 0 };
const nanosecondsPerMillisecond = 1_000_000;
const minuteMs = 60_000;
const hourMs = 60 * minuteMs;
const dayMs = 24 * hourMs;
const fractionBeyondMilliseconds = /(\.\d{3})\d+/;

export function groupSummary(checks: readonly HealthCheck[]): HealthState {
  return checks.reduce<HealthState>(
    (worst, check) => (severity[check.state] > severity[worst] ? check.state : worst),
    "off",
  );
}

export function systemGroups(snapshot: HealthSnapshot): SystemGroup[] {
  return healthGroups.flatMap((group) => {
    const checks = snapshot.checks.filter((check) => check.group === group);
    return checks.length === 0 ? [] : [{ group, checks, summary: groupSummary(checks) }];
  });
}

export function instantMilliseconds(value: string): number | null {
  const milliseconds = Date.parse(value.replace(fractionBeyondMilliseconds, "$1"));
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

export function uptimeMilliseconds(started: string, probedAt: string): number | null {
  const startedAt = instantMilliseconds(started);
  const probed = instantMilliseconds(probedAt);
  if (startedAt === null || probed === null) {
    return null;
  }
  return Math.max(0, probed - startedAt);
}

export function uptimeText(milliseconds: number, t: Translate): string {
  const minutes = Math.floor(milliseconds / minuteMs);
  const hours = Math.floor(milliseconds / hourMs);
  const days = Math.floor(milliseconds / dayMs);
  if (days > 0) {
    return t("system.uptime.days", { days, hours: hours % 24 });
  }
  if (hours > 0) {
    return t("system.uptime.hours", { hours, minutes: minutes % 60 });
  }
  return t("system.uptime.minutes", { minutes });
}

export function latencyText(latencyNs: number, t: Translate): string | null {
  if (latencyNs <= 0) {
    return null;
  }
  const milliseconds = latencyNs / nanosecondsPerMillisecond;
  if (milliseconds < 1) {
    return t("system.latency.under");
  }
  return t("system.latency", { ms: Math.round(milliseconds) });
}

export function noticeText(notice: Notice | null, t: Translate): string | null {
  if (notice === null) {
    return null;
  }
  const look = noticeLook(notice);
  return t(look.key, look.params);
}

export function memoryChecks(snapshot: HealthSnapshot): HealthCheck[] {
  return snapshot.checks.filter((check) => check.group === "memory");
}

export function faultNotice(fault: SignalFault): { code: FailureCode; detail: string } {
  if (fault.kind === "refused") {
    return { code: "service_refused", detail: fault.reason };
  }
  return { code: fault.failure.code, detail: fault.failure.detail };
}
