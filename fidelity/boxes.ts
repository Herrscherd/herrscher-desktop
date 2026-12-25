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
  wrapped: boolean;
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

function shrunk(rect: BoxRect, margin: number): BoxRect {
  return {
    left: rect.left + margin,
    top: rect.top + margin,
    right: rect.right - margin,
    bottom: rect.bottom - margin,
  };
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
  const containment = check.inside.flatMap(({ inner, outer, margin = 0, toBottom = false }) => {
    const innerRect = measured.get(inner)?.rect ?? null;
    const outerRect = measured.get(outer)?.rect ?? null;
    if (innerRect === null || outerRect === null) {
      return [`${inner} ou ${outer} absent de la page`];
    }
    const allowed = shrunk(outerRect, margin);
    const gap = allowed.bottom - innerRect.bottom;
    if (isInside(innerRect, allowed)) {
      return toBottom && gap > tolerance
        ? [`${inner} s'arrête ${Math.round(gap)} px avant le bas de ${outer}`]
        : [];
    }
    const failure =
      margin === 0 ? `sort de ${outer}` : `à moins de ${margin} px du bord de ${outer}`;
    return [`${inner} ${failure} : ${overflowOf(innerRect, allowed)}`];
  });
  const labels = [...new Set([...check.untruncated, ...check.oneLine])].flatMap((fid) => {
    const box = measured.get(fid);
    if (box === undefined || box.rect === null) {
      return [`${fid} absent de la page`];
    }
    return [
      ...(box.truncated && check.untruncated.includes(fid) ? [`${fid} est tronqué`] : []),
      ...(box.wrapped && check.oneLine.includes(fid) ? [`${fid} passe à la ligne`] : []),
    ];
  });
  const apart = apartFailuresOf(check.apart ?? [], measured);
  const heights = (check.maxHeight ?? []).flatMap(({ fid, px }) => {
    const rect = measured.get(fid)?.rect ?? null;
    if (rect === null) {
      return [`${fid} absent de la page`];
    }
    const height = rect.bottom - rect.top;
    return height > px + tolerance
      ? [`${fid} fait ${Math.round(height)} px de haut, au plus ${px} attendus`]
      : [];
  });
  return [...containment, ...labels, ...heights, ...apart];
}
