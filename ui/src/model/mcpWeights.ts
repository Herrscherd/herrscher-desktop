import type { Reading } from "./listing";

export async function weightsByAgent<R>(
  names: string[],
  load: (name: string) => Promise<Reading<R>>,
): Promise<Reading<Map<string, Reading<R>>>> {
  const entries = await Promise.all(names.map(async (name) => [name, await load(name)] as const));
  return { ok: true, value: new Map(entries) };
}
