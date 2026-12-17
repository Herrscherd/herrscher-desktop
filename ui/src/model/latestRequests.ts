import { applyIfOnScreen } from "./sessionAction";

export function latestRequests(): () => () => boolean {
  let generation = 0;
  return () => {
    generation += 1;
    const ticket = generation;
    return () => ticket === generation;
  };
}

export async function applyLatest<T>(
  start: () => () => boolean,
  load: () => Promise<T>,
  apply: (value: T) => void,
): Promise<void> {
  const isLatest = start();
  const value = await load();
  if (isLatest()) {
    apply(value);
  }
}

export async function applyLatestOnScreen<T>(
  start: () => () => boolean,
  target: string,
  current: () => string,
  load: () => Promise<T>,
  apply: (value: T) => void,
): Promise<void> {
  const isLatest = start();
  await applyIfOnScreen(target, current, load, (value) => {
    if (isLatest()) {
      apply(value);
    }
  });
}
