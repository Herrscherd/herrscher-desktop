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
