import { family } from "../verbs/declare";
import { oneOf } from "./health";
import type { PatchLine } from "./review";
import { countOf, rowsOf } from "./skillLibrary";
import { decodeJson, isRow, type Row, text, textList } from "./wire";

export interface SkillProposal {
  skill: string;
  id: string;
  base: number | null;
  author: string;
  session: string;
  note: string;
}

export const diffOps = ["+", "-", " ", "~"] as const;
export type DiffOp = (typeof diffOps)[number];

export interface SkillDiffLine {
  op: DiffOp;
  text: string;
}

export interface SkillDiffFile {
  file: string;
  state: string;
  section: string;
  binary: boolean;
  truncated: boolean;
  lines: SkillDiffLine[];
}

export const proposalChecks = ["frontmatter", "secrets", "links"] as const;
export type ProposalCheck = (typeof proposalChecks)[number];

export interface SkillChange {
  proposal: SkillProposal;
  current: number | null;
  files: SkillDiffFile[];
  checks: ProposalCheck[];
}

export interface SkillProposals {
  pending: SkillProposal[];
  unreadable: string[];
}

function proposalOf(row: Row): SkillProposal | null {
  const skill = text(row, "skill");
  const number = countOf(row, "id");
  const id = text(row, "id") || (number === null ? "" : String(number));
  return skill === "" || id === ""
    ? null
    : {
        skill,
        id,
        base: countOf(row, "base"),
        author: text(row, "agent") || text(row, "author"),
        session: text(row, "session"),
        note: text(row, "note"),
      };
}

export function parseProposals(json: string): SkillProposals | null {
  const decoded = decodeJson(json);
  return isRow(decoded)
    ? {
        pending: rowsOf(decoded, "proposals")
          .map(proposalOf)
          .filter((proposal) => proposal !== null),
        unreadable: [
          ...new Set(
            rowsOf(decoded, "unreadable")
              .map((row) => text(row, "skill"))
              .filter((name) => name !== ""),
          ),
        ],
      }
    : null;
}

function diffLineOf(row: Row): SkillDiffLine | null {
  const op = oneOf(text(row, "op"), diffOps);
  return op === null ? null : { op, text: text(row, "text") };
}

function diffFileOf(row: Row): SkillDiffFile {
  return {
    file: text(row, "file"),
    state: text(row, "state"),
    section: text(row, "section"),
    binary: row.binary === true,
    truncated: row.truncated === true,
    lines: rowsOf(row, "lines")
      .map(diffLineOf)
      .filter((line) => line !== null),
  };
}

export function parseSkillChange(json: string): SkillChange | null {
  const decoded = decodeJson(json);
  const proposal = isRow(decoded) ? proposalOf(decoded) : null;
  return isRow(decoded) && proposal !== null
    ? {
        proposal,
        current: countOf(decoded, "current"),
        files: rowsOf(decoded, "files").map(diffFileOf),
        checks: textList(decoded, "checks")
          .map((check) => oneOf(check, proposalChecks))
          .filter((check) => check !== null),
      }
    : null;
}

export interface DiffSize {
  files: number;
  added: number;
  removed: number;
  partial: boolean;
}

function linesWith(file: SkillDiffFile, op: DiffOp): number {
  return file.lines.filter((line) => line.op === op).length;
}

export function diffSize(files: readonly SkillDiffFile[]): DiffSize {
  const total = (op: DiffOp) => files.reduce((sum, file) => sum + linesWith(file, op), 0);
  return {
    files: files.length,
    added: total("+"),
    removed: total("-"),
    partial: files.some((file) => file.truncated || file.binary),
  };
}

export const previewLineLimit = 8;

export function diffPreview(files: readonly SkillDiffFile[]): SkillDiffFile | null {
  const weight = (file: SkillDiffFile) => linesWith(file, "+") + linesWith(file, "-");
  const busiest = files.reduce<SkillDiffFile | null>(
    (best, file) => (best === null || weight(file) > weight(best) ? file : best),
    null,
  );
  if (busiest === null) {
    return null;
  }
  const gap = busiest.lines.findIndex((line, index) => index > 0 && line.op === "~");
  const first = busiest.lines
    .slice(0, gap === -1 ? busiest.lines.length : gap)
    .filter((line) => line.op !== "~");
  return { ...busiest, lines: first.slice(0, previewLineLimit) };
}

export function proposedVersion(change: Pick<SkillChange, "current">): number | null {
  return change.current === null ? null : change.current + 1;
}

const skill = family("skill");

export const skillProposalsVerb = skill.read("proposals", parseProposals, { json: true });
export const skillChangeVerb = skill.read("proposal", parseSkillChange, {
  json: true,
  operands: ["name", "id"] as const,
});

const patchKinds = {
  "+": "added",
  "-": "removed",
  " ": "context",
  "~": "meta",
} as const satisfies Record<DiffOp, PatchLine["kind"]>;

export function patchLines(
  { lines }: Pick<SkillDiffFile, "lines">,
  head: string,
  gap: string,
): PatchLine[] {
  const unnumbered = { oldLine: null, newLine: null };
  return [
    { kind: "hunk", text: head, ...unnumbered },
    ...lines.map(({ op, text: written }) => ({
      kind: patchKinds[op],
      text: op === "~" ? gap : `${op} ${written}`,
      ...unnumbered,
    })),
  ];
}
