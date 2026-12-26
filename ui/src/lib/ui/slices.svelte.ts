export const sliceRows = 300;

export interface Slices {
  readonly shown: number;
}

export function growingSlices(total: () => number): Slices {
  let allowed = $state(sliceRows);
  $effect(() => {
    if (allowed >= total()) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      allowed += sliceRows;
    });
    return () => cancelAnimationFrame(frame);
  });
  return {
    get shown() {
      return Math.min(allowed, total());
    },
  };
}
