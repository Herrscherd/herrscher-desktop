import { applyIfOnScreen } from "./sessionAction";

export function latestRequests(): () => () => boolean {
  let generation = 0;
  return () => {
    generation += 1;
    const ticket = generation;
    return () => ticket === generation;
  };
}

function admitIfLatest<T>(
  start: () => () => boolean,
  apply: (value: T) => void,
): (value: T) => void {
  const isLatest = start();
  return (value) => {
    if (isLatest()) {
      apply(value);
    }
  };
}

export async function applyLatest<T>(
  start: () => () => boolean,
  load: () => Promise<T>,
  apply: (value: T) => void,
): Promise<void> {
  const admit = admitIfLatest(start, apply);
  admit(await load());
}

export async function applyLatestOnScreen<T>(
  start: () => () => boolean,
  target: string,
  current: () => string,
  load: () => Promise<T>,
  apply: (value: T) => void,
): Promise<void> {
  const admit = admitIfLatest(start, apply);
  await applyIfOnScreen(target, current, load, admit);
}

export const readAbandonMilliseconds = 90_000;

export function latestReads(
  now: () => number = () => Date.now(),
  abandonAfter = readAbandonMilliseconds,
) {
  const start = latestRequests();
  const startedAt = new Map<number, number>();
  let nextRead = 0;
  const counted =
    <T>(read: () => Promise<T>) =>
    async () => {
      const id = nextRead;
      nextRead += 1;
      startedAt.set(id, now());
      try {
        return await read();
      } finally {
        startedAt.delete(id);
      }
    };
  return {
    apply: <T>(load: () => Promise<T>, apply: (value: T) => void) =>
      applyLatest(start, counted(load), apply),
    applyOnScreen: <T>(
      target: string,
      current: () => string,
      load: () => Promise<T>,
      apply: (value: T) => void,
    ) => applyLatestOnScreen(start, target, current, counted(load), apply),
    trackedReads: () => startedAt.size,
    whenIdle: (run: () => void) => {
      const cutoff = now() - abandonAfter;
      for (const [id, since] of startedAt) {
        if (since <= cutoff) {
          startedAt.delete(id);
        }
      }
      if (startedAt.size === 0) {
        run();
      }
    },
  };
}
