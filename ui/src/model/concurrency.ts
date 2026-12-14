export async function settleLimited<T, R>(
  items: readonly T[],
  width: number,
  run: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const settled: PromiseSettledResult<R>[] = [];
  const pending = items.map((item, index) => ({ item, index }));
  const lane = async () => {
    for (let entry = pending.shift(); entry !== undefined; entry = pending.shift()) {
      settled[entry.index] = await run(entry.item).then(
        (value): PromiseFulfilledResult<R> => ({ status: "fulfilled", value }),
        (reason: unknown): PromiseRejectedResult => ({ status: "rejected", reason }),
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, lane));
  return settled;
}
