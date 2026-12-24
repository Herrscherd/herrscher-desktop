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
