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
