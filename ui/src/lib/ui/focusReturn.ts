export interface Focusable {
  focus(): void;
}

export function firstConnected<T extends { readonly isConnected: boolean }>(
  candidates: readonly (T | null | undefined)[],
): T | undefined {
  for (const candidate of candidates) {
    if (candidate?.isConnected) {
      return candidate;
    }
  }
  return undefined;
}

export function focusOnOpen<T extends Focusable>(
  panel: T,
  targets: readonly T[],
  isField: (target: T) => boolean,
): void {
  const target = targets.find(isField) ?? targets[0] ?? panel;
  target.focus();
}
