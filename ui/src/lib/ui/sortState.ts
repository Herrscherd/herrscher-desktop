export type SortDirection = "ascending" | "descending";

export interface SortState<Key extends string> {
  key: Key;
  direction: SortDirection;
}

export function ariaSortOf<Key extends string>(
  state: SortState<Key> | null | undefined,
  key: Key,
): SortDirection | undefined {
  if (state === null || state === undefined) {
    return undefined;
  }
  return state.key === key ? state.direction : undefined;
}
