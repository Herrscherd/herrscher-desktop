export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Snapshot {
  box: Box;
  styles: Record<string, string>;
}

export type Divergence =
  | { kind: "missing"; fid: string; side: "maquette" | "app" }
  | { kind: "duplicate"; fid: string; side: "maquette" | "app"; count: number }
  | { kind: "box"; fid: string; field: keyof Box; maquette: number; app: number; delta: number }
  | { kind: "style"; fid: string; property: string; maquette: string; app: string };

export const boxTolerancePx = 0.5;

export const boxFields: readonly (keyof Box)[] = ["x", "y", "width", "height"];

export const styleProperties: readonly string[] = [
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "color",
  "background-color",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "border-top-style",
  "border-right-style",
  "border-bottom-style",
  "border-left-style",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-right-radius",
  "border-bottom-left-radius",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "row-gap",
  "column-gap",
  "box-shadow",
  "opacity",
];

const colorChannels = /-?\d*\.?\d+/g;
const colorFunction = /^rgba?\(/;

export function normalizeStyle(value: string): string {
  const trimmed = value.trim();
  if (!colorFunction.test(trimmed)) {
    return trimmed.replace(/\s+/g, " ");
  }
  const numbers = trimmed.match(colorChannels)?.map(Number) ?? [];
  const [red = 0, green = 0, blue = 0, alpha = 1] = numbers;
  return `rgba(${red},${green},${blue},${Number(alpha.toFixed(3))})`;
}

export function indexByFid(elements: readonly { fid: string; snapshot: Snapshot }[]): {
  snapshots: Map<string, Snapshot>;
  duplicates: Map<string, number>;
} {
  const snapshots = new Map<string, Snapshot>();
  const counts = new Map<string, number>();
  for (const element of elements) {
    counts.set(element.fid, (counts.get(element.fid) ?? 0) + 1);
    if (!snapshots.has(element.fid)) {
      snapshots.set(element.fid, element.snapshot);
    }
  }
  const duplicates = new Map([...counts].filter(([, count]) => count > 1));
  return { snapshots, duplicates };
}

export function compareSnapshots(fid: string, maquette: Snapshot, app: Snapshot): Divergence[] {
  const boxes = boxFields.flatMap((field): Divergence[] => {
    const delta = app.box[field] - maquette.box[field];
    if (Math.abs(delta) <= boxTolerancePx) {
      return [];
    }
    return [{ kind: "box", fid, field, maquette: maquette.box[field], app: app.box[field], delta }];
  });
  const styles = styleProperties.flatMap((property): Divergence[] => {
    const expected = normalizeStyle(maquette.styles[property] ?? "");
    const actual = normalizeStyle(app.styles[property] ?? "");
    if (expected === actual) {
      return [];
    }
    return [{ kind: "style", fid, property, maquette: expected, app: actual }];
  });
  return [...boxes, ...styles];
}

export function compareScreen(
  maquette: readonly { fid: string; snapshot: Snapshot }[],
  app: readonly { fid: string; snapshot: Snapshot }[],
): Divergence[] {
  const left = indexByFid(maquette);
  const right = indexByFid(app);
  const fids = [...new Set([...left.snapshots.keys(), ...right.snapshots.keys()])].sort();
  const divergences: Divergence[] = [];
  for (const fid of fids) {
    const expected = left.snapshots.get(fid);
    const actual = right.snapshots.get(fid);
    if (expected === undefined) {
      divergences.push({ kind: "missing", fid, side: "maquette" });
    } else if (actual === undefined) {
      divergences.push({ kind: "missing", fid, side: "app" });
    } else {
      divergences.push(...compareSnapshots(fid, expected, actual));
    }
  }
  for (const [fid, count] of left.duplicates) {
    divergences.push({ kind: "duplicate", fid, side: "maquette", count });
  }
  for (const [fid, count] of right.duplicates) {
    divergences.push({ kind: "duplicate", fid, side: "app", count });
  }
  return divergences;
}

export function describeDivergence(divergence: Divergence): string {
  switch (divergence.kind) {
    case "missing":
      return `${divergence.fid}: absent côté ${divergence.side}`;
    case "duplicate":
      return `${divergence.fid}: ${divergence.count} occurrences côté ${divergence.side}, appariée à la première`;
    case "box":
      return `${divergence.fid}: ${divergence.field} maquette ${divergence.maquette} / app ${divergence.app} (écart ${divergence.delta.toFixed(2)} px)`;
    case "style":
      return `${divergence.fid}: ${divergence.property} maquette « ${divergence.maquette} » / app « ${divergence.app} »`;
  }
}

export function failsGate(
  status: "conforme" | "en-cours",
  outcome: { error: string | null; divergences: readonly Divergence[] },
): boolean {
  return status === "conforme" && (outcome.error !== null || outcome.divergences.length > 0);
}
