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
  return [...containment, ...labels];
}
