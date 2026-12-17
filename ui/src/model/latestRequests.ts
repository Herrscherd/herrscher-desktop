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

export function latestReads() {
  const start = latestRequests();
  let inFlight = 0;
  const counted =
    <T>(read: () => Promise<T>) =>
    async () => {
      inFlight += 1;
      try {
        return await read();
      } finally {
        inFlight -= 1;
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
    whenIdle: (run: () => void) => {
      if (inFlight === 0) {
        run();
      }
    },
  };
}
