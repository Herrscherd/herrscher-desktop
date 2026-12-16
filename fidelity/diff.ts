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
  | { kind: "empty"; fid: string; side: "maquette" | "app" }
  | { kind: "box"; fid: string; field: keyof Box; maquette: number; app: number; delta: number }
  | { kind: "style"; fid: string; property: string; maquette: string; app: string };

export interface ScreenGate {
  status: "conforme" | "en-cours";
  maxPixelsDiffering: number;
}

export interface GateOutcome {
  error: string | null;
  divergences: readonly Divergence[];
  pixelsDiffering: number | null;
}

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

function emptyDivergences(fid: string, snapshot: Snapshot, side: "maquette" | "app"): Divergence[] {
  const { width, height } = snapshot.box;
  return width === 0 || height === 0 ? [{ kind: "empty", fid, side }] : [];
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
      divergences.push(
        ...emptyDivergences(fid, expected, "maquette"),
        ...emptyDivergences(fid, actual, "app"),
        ...compareSnapshots(fid, expected, actual),
      );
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
    case "empty":
      return `${divergence.fid}: boîte de largeur ou de hauteur nulle côté ${divergence.side}`;
    case "box":
      return `${divergence.fid}: ${divergence.field} maquette ${divergence.maquette} / app ${divergence.app} (écart ${divergence.delta.toFixed(2)} px)`;
    case "style":
      return `${divergence.fid}: ${divergence.property} maquette « ${divergence.maquette} » / app « ${divergence.app} »`;
  }
}

export interface TextNode {
  fid: string;
  ordinal: number;
  text: string;
  box: Box;
  styles: Record<string, string>;
}

export type TextDivergence =
  | {
      kind: "box";
      fid: string;
      ordinal: number;
      text: string;
      field: keyof Box;
      maquette: number;
      app: number;
      delta: number;
    }
  | {
      kind: "style";
      fid: string;
      ordinal: number;
      text: string;
      property: string;
      maquette: string;
      app: string;
    };

export const textStyleProperties: readonly string[] = [
  "font-family",
  "font-size",
  "font-weight",
  "font-feature-settings",
  "-webkit-font-smoothing",
  "line-height",
  "letter-spacing",
  "color",
  "opacity",
];

export const textTolerancePx = 0.1;

export const maxTextLinesPerScreen = 20;

export function compareTextNodes(
  maquette: readonly TextNode[],
  app: readonly TextNode[],
): TextDivergence[] {
  const appByKey = new Map(app.map((node) => [`${node.fid}#${node.ordinal}`, node]));
  return maquette.flatMap((expected): TextDivergence[] => {
    const actual = appByKey.get(`${expected.fid}#${expected.ordinal}`);
    if (actual === undefined) {
      return [];
    }
    const place = { fid: expected.fid, ordinal: expected.ordinal, text: expected.text };
    const boxes = boxFields.flatMap((field): TextDivergence[] => {
      const delta = Number((actual.box[field] - expected.box[field]).toFixed(6));
      if (Math.abs(delta) <= textTolerancePx) {
        return [];
      }
      return [
        {
          kind: "box",
          ...place,
          field,
          maquette: expected.box[field],
          app: actual.box[field],
          delta,
        },
      ];
    });
    const styles = textStyleProperties.flatMap((property): TextDivergence[] => {
      const maquette = normalizeStyle(expected.styles[property] ?? "");
      const app = normalizeStyle(actual.styles[property] ?? "");
      return maquette === app ? [] : [{ kind: "style", ...place, property, maquette, app }];
    });
    return [...boxes, ...styles];
  });
}

export function describeTextDivergence(divergence: TextDivergence): string {
  const place = `${divergence.fid} « ${divergence.text} »`;
  if (divergence.kind === "style") {
    return `${place} : ${divergence.property} maquette ${divergence.maquette} / app ${divergence.app}`;
  }
  return `${place} : ${divergence.field} maquette ${divergence.maquette} / app ${divergence.app} (écart ${divergence.delta.toFixed(2)} px)`;
}

export function failsGate(screen: ScreenGate, outcome: GateOutcome): boolean {
  if (outcome.error !== null) {
    return true;
  }
  if (outcome.divergences.some((divergence) => divergence.kind === "duplicate")) {
    return true;
  }
  if (screen.status !== "conforme") {
    return false;
  }
  return (
    outcome.divergences.length > 0 ||
    outcome.pixelsDiffering === null ||
    outcome.pixelsDiffering > screen.maxPixelsDiffering
  );
}

export type MeasuredStatus = "conforme" | "en-cours" | "erreur";

export function measuredStatus(maxPixelsDiffering: number, outcome: GateOutcome): MeasuredStatus {
  if (outcome.error !== null) {
    return "erreur";
  }
  const matches =
    outcome.divergences.length === 0 &&
    outcome.pixelsDiffering !== null &&
    outcome.pixelsDiffering <= maxPixelsDiffering;
  return matches ? "conforme" : "en-cours";
}
