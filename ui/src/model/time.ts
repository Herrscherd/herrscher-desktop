export type Elapsed =
  | { unit: "minutes"; count: number }
  | { unit: "hours"; count: number }
  | { unit: "days"; count: number }
  | { unit: "yesterday" };

const minuteMs = 60_000;
const hourMs = 60 * minuteMs;

function startOfDay(instant: Date): number {
  return new Date(instant.getFullYear(), instant.getMonth(), instant.getDate()).getTime();
}

const dayMs = 24 * hourMs;

export function elapsedSince(startedAt: number, now: number): Elapsed {
  const startDay = startOfDay(new Date(startedAt));
  const nowDay = startOfDay(new Date(now));
  const days = Math.round((nowDay - startDay) / dayMs);
  if (days === 1) {
    return { unit: "yesterday" };
  }
  if (days > 1) {
    return { unit: "days", count: days };
  }
  const elapsed = Math.max(0, now - startedAt);
  if (elapsed < hourMs) {
    return { unit: "minutes", count: Math.floor(elapsed / minuteMs) };
  }
  return { unit: "hours", count: Math.floor(elapsed / hourMs) };
}
