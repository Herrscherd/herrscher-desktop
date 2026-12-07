export function latestRequests(): () => () => boolean {
  let generation = 0;
  return () => {
    generation += 1;
    const ticket = generation;
    return () => ticket === generation;
  };
}
