import { boxTolerancePx, type Divergence } from "./diff.ts";

export type ExpectedDivergences = Record<string, Divergence[]>;

export interface Drift {
  unexpected: Divergence[];
  resolved: Divergence[];
}

function sortedEntries(record: Record<string, unknown>): [string, unknown][] {
  return Object.entries(record).sort(([left], [right]) => left.localeCompare(right));
}

export function divergenceKey(divergence: Divergence): string {
  return JSON.stringify(Object.fromEntries(sortedEntries(divergence)));
}

function sameBoxWithinTolerance(
  left: Extract<Divergence, { kind: "box" }>,
  right: Extract<Divergence, { kind: "box" }>,
): boolean {
  return (
    left.fid === right.fid &&
    left.field === right.field &&
    Math.abs(left.app - right.app) <= boxTolerancePx &&
    Math.abs(left.maquette - right.maquette) <= boxTolerancePx
  );
}

function sameDivergence(left: Divergence, right: Divergence): boolean {
  if (left.kind === "box" && right.kind === "box") {
    return sameBoxWithinTolerance(left, right);
  }
  return divergenceKey(left) === divergenceKey(right);
}

export function driftOf(expected: readonly Divergence[], measured: readonly Divergence[]): Drift {
  return {
    unexpected: measured.filter(
      (divergence) => !expected.some((frozen) => sameDivergence(frozen, divergence)),
    ),
    resolved: expected.filter(
      (frozen) => !measured.some((divergence) => sameDivergence(frozen, divergence)),
    ),
  };
}

export function parseExpected(text: string): ExpectedDivergences {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("expected.json : la racine doit être un objet");
  }
  for (const [name, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) {
      throw new Error(`expected.json : ${name} doit être une liste d'écarts`);
    }
  }
  return raw as ExpectedDivergences;
}

function canonical(divergences: readonly Divergence[]): Divergence[] {
  return divergences
    .map((divergence) => Object.fromEntries(sortedEntries(divergence)) as Divergence)
    .sort((left, right) => divergenceKey(left).localeCompare(divergenceKey(right)));
}

export function serializeExpected(expected: ExpectedDivergences): string {
  const sorted = Object.fromEntries(
    Object.entries(expected)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([name, list]) => [name, canonical(list)]),
  );
  return `${JSON.stringify(sorted, null, 2)}\n`;
}
