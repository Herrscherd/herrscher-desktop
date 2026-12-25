export interface Focusable {
  focus(options?: FocusOptions): void;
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

export interface ReturnTarget {
  readonly returnTo: HTMLElement | null;
  readonly fallback: (() => HTMLElement | null) | undefined;
}

export interface ReturnLookup {
  byId(id: string): HTMLElement | null;
  activeRailItem(): HTMLElement | null;
}

export function returnCandidates(
  target: ReturnTarget,
  lookup: ReturnLookup,
): (HTMLElement | null | undefined)[] {
  const { returnTo, fallback } = target;
  return [
    returnTo,
    returnTo === null ? null : lookup.byId(returnTo.id),
    fallback?.() ?? null,
    lookup.activeRailItem(),
  ];
}

export function focusOnOpen<T extends Focusable>(
  panel: T,
  targets: readonly T[],
  isField: (target: T) => boolean,
): void {
  const target = targets.find(isField) ?? targets[0] ?? panel;
  target.focus();
}
