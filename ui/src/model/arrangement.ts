export function canMoveEntry(ids: string[], id: string, delta: number): boolean {
  const index = ids.indexOf(id);
  const target = index + delta;
  return index !== -1 && target >= 0 && target < ids.length;
}

export function moveEntry(ids: string[], id: string, delta: number): string[] {
  if (!canMoveEntry(ids, id, delta)) {
    return ids;
  }
  const index = ids.indexOf(id);
  const target = index + delta;
  const moved = [...ids];
  moved.splice(index, 1);
  moved.splice(target, 0, id);
  return moved;
}

export function orderBy<T>(items: T[], keyOf: (item: T) => string, order: string[]): T[] {
  const rank = new Map(order.map((key, index) => [key, index]));
  const position = (item: T) => rank.get(keyOf(item)) ?? order.length;
  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) => position(left.item) - position(right.item) || left.index - right.index)
    .map(({ item }) => item);
}

export function visibleIn<T>(items: T[], keyOf: (item: T) => string, hidden: string[]): T[] {
  return items.filter((item) => !hidden.includes(keyOf(item)));
}
