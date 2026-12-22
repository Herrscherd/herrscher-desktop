import { type BankEntry, type Decision, decisions, isDecision } from "./gallery";
import { decodeJson, isRow, type Row, text, textList } from "./wire";

export interface ProposedChange {
  id: number;
  verdict: Decision;
  reason: string;
  tags: string[];
}

export type TriageStepKind = "search" | "look" | "compare";

export interface TriageStep {
  kind: TriageStepKind;
  text: string;
  detail: string;
}

export interface TriageProposal {
  id: string;
  bank: string;
  session: string;
  lot: string;
  summary: string;
  changes: ProposedChange[];
  steps: TriageStep[];
}

export interface ProposedEntry {
  entry: BankEntry;
  change: ProposedChange;
}

export interface TriageTally {
  verdicts: Record<Decision, number>;
  tags: number;
}

function listIn(row: Row, key: string): Row[] {
  const decoded = decodeJson(text(row, key));
  return Array.isArray(decoded) ? decoded.filter(isRow) : [];
}

function parseChange(row: Row): ProposedChange | null {
  const verdict = text(row, "status");
  const id = row.id;
  if (typeof id !== "number" || !isDecision(verdict)) {
    return null;
  }
  return { id, verdict, reason: text(row, "reason"), tags: textList(row, "tags") };
}

const stepKinds: readonly string[] = ["search", "look", "compare"];

function isStepKind(value: string): value is TriageStepKind {
  return stepKinds.includes(value);
}

function parseStep(row: Row): TriageStep | null {
  const kind = text(row, "kind");
  return isStepKind(kind) ? { kind, text: text(row, "text"), detail: text(row, "detail") } : null;
}

function parseProposal(row: Row): TriageProposal | null {
  const values = isRow(row.values) ? row.values : {};
  const paths = isRow(row.paths) ? row.paths : {};
  const changes = listIn(values, "changes").flatMap((item) => parseChange(item) ?? []);
  if (text(row, "operation") !== "triage" || changes.length === 0) {
    return null;
  }
  return {
    id: text(row, "id"),
    bank: text(row, "target"),
    session: text(row, "proposer"),
    lot: text(paths, "lot"),
    summary: text(values, "summary"),
    changes,
    steps: listIn(values, "steps").flatMap((item) => parseStep(item) ?? []),
  };
}

export function parseProposals(json: string): TriageProposal[] | null {
  const decoded = decodeJson(json);
  return Array.isArray(decoded)
    ? decoded.filter(isRow).flatMap((row) => parseProposal(row) ?? [])
    : null;
}

export function proposalFor(
  proposals: readonly TriageProposal[],
  bank: string,
  lot: string,
): TriageProposal | null {
  return proposals.find((item) => item.bank === bank && item.lot === lot) ?? null;
}

export function tallyOf(changes: readonly ProposedChange[]): TriageTally {
  const verdicts: Record<Decision, number> = { keep: 0, maybe: 0, reject: 0 };
  let tags = 0;
  for (const change of changes) {
    verdicts[change.verdict] += 1;
    tags += change.tags.length;
  }
  return { verdicts, tags };
}

export function nextDecision(verdict: Decision): Decision {
  return decisions[(decisions.indexOf(verdict) + 1) % decisions.length] ?? "keep";
}

export function revisedChanges(
  changes: readonly ProposedChange[],
  edits: ReadonlyMap<number, Decision>,
): ProposedChange[] {
  return changes.map((change) => ({ ...change, verdict: edits.get(change.id) ?? change.verdict }));
}

export function proposedEntries(
  changes: readonly ProposedChange[],
  entries: readonly BankEntry[],
): ProposedEntry[] {
  const known = new Map(entries.map((entry) => [entry.id, entry]));
  return changes.flatMap((change) => {
    const entry = known.get(change.id);
    return entry === undefined ? [] : [{ entry, change }];
  });
}

export function changesJson(changes: readonly ProposedChange[]): string {
  return JSON.stringify(
    changes.map(({ id, verdict, reason, tags }) => ({ id, status: verdict, reason, tags })),
  );
}

export interface StepPart {
  code: boolean;
  text: string;
}

export function stepParts(line: string): StepPart[] {
  return line
    .split("`")
    .map((part, index) => ({ code: index % 2 === 1, text: part }))
    .filter((part) => part.text !== "");
}
