export const minuteMs = 60_000;
export const hourMs = 60 * minuteMs;
export const dayMs = 24 * hourMs;
export const fixtureNowMs = Date.parse("2026-12-16T14:08:40Z");

export function minutesAgo(minutes: number): string {
  return new Date(fixtureNowMs - minutes * minuteMs).toISOString();
}

export function secondsAgo(seconds: number): string {
  return new Date(fixtureNowMs - seconds * 1000).toISOString();
}

export function daysAgo(days: number): string {
  return daysAhead(-days);
}

export function daysAhead(days: number): string {
  return new Date(fixtureNowMs + days * dayMs).toISOString();
}

export function clockStoppedAt(nowMs: number, base: DateConstructor): DateConstructor {
  return new Proxy(base, {
    construct: (target, args) => Reflect.construct(target, args.length === 0 ? [nowMs] : args),
    get: (target, key) => (key === "now" ? () => nowMs : Reflect.get(target, key)),
  });
}

export function stopClock(nowMs: number = fixtureNowMs): void {
  globalThis.Date = clockStoppedAt(nowMs, Date);
}
