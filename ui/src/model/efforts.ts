import type { MessageKey, Translate } from "../i18n";

const effortLabelKeys = {
  low: "newSession.effort.low",
  medium: "newSession.effort.medium",
  high: "newSession.effort.high",
  xhigh: "newSession.effort.xhigh",
  max: "newSession.effort.max",
} as const satisfies Record<string, MessageKey>;

export type Effort = keyof typeof effortLabelKeys;

export function isEffort(level: string): level is Effort {
  return Object.hasOwn(effortLabelKeys, level);
}

export function knownEfforts(levels: readonly string[]): Effort[] {
  return levels.filter(isEffort);
}

export function effortLabelKey(level: Effort): MessageKey {
  return effortLabelKeys[level];
}

export function effortText(level: string, translate: Translate): string {
  return isEffort(level) ? translate(effortLabelKey(level)) : level;
}
