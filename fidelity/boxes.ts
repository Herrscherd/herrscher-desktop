import type { BoxCheck } from "./viewport.ts";

export interface BoxRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface BoxMeasure {
  rect: BoxRect | null;
  truncated: boolean;
}

const tolerance = 0.5;

function isInside(inner: BoxRect, outer: BoxRect): boolean {
  return (
    inner.left >= outer.left - tolerance &&
    inner.top >= outer.top - tolerance &&
    inner.right <= outer.right + tolerance &&
    inner.bottom <= outer.bottom + tolerance
  );
}

function overflowOf(inner: BoxRect, outer: BoxRect): string {
  const sides = [
    ["à gauche", outer.left - inner.left],
    ["en haut", outer.top - inner.top],
    ["à droite", inner.right - outer.right],
    ["en bas", inner.bottom - outer.bottom],
  ] as const;
  return sides
    .filter(([, pixels]) => pixels > tolerance)
    .map(([side, pixels]) => `${side} de ${Math.round(pixels)} px`)
    .join(", ");
}

function overlapPixelsOf(first: BoxRect, second: BoxRect): { width: number; height: number } {
  return {
    width: Math.min(first.right, second.right) - Math.max(first.left, second.left),
    height: Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top),
  };
}

function apartFailuresOf(
  fids: readonly string[],
  measured: ReadonlyMap<string, BoxMeasure>,
): string[] {
  const missing = fids.flatMap((fid) =>
    (measured.get(fid)?.rect ?? null) === null ? [`${fid} absent de la page`] : [],
  );
  const overlaps = fids.flatMap((first, index) =>
    fids.slice(index + 1).flatMap((second) => {
      const firstRect = measured.get(first)?.rect ?? null;
      const secondRect = measured.get(second)?.rect ?? null;
      if (firstRect === null || secondRect === null) {
        return [];
      }
      const { width, height } = overlapPixelsOf(firstRect, secondRect);
      if (width <= tolerance || height <= tolerance) {
        return [];
      }
      return [`${first} chevauche ${second} de ${Math.round(width)} px`];
    }),
  );
  return [...missing, ...overlaps];
}

export function boxFailures(check: BoxCheck, measured: ReadonlyMap<string, BoxMeasure>): string[] {
  const containment = check.inside.flatMap(({ inner, outer }) => {
    const innerRect = measured.get(inner)?.rect ?? null;
    const outerRect = measured.get(outer)?.rect ?? null;
    if (innerRect === null || outerRect === null) {
      return [`${inner} ou ${outer} absent de la page`];
    }
    if (isInside(innerRect, outerRect)) {
      return [];
    }
    return [`${inner} sort de ${outer} : ${overflowOf(innerRect, outerRect)}`];
  });
  const labels = check.untruncated.flatMap((fid) => {
    const box = measured.get(fid);
    if (box === undefined || box.rect === null) {
      return [`${fid} absent de la page`];
    }
    return box.truncated ? [`${fid} est tronqué`] : [];
  });
  const apart = apartFailuresOf(check.apart, measured);
  return [...containment, ...labels, ...apart];
}
